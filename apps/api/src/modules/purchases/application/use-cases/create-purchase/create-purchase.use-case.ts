import type {
  IPurchasesRepository,
  PurchaseCard,
  PurchaseCreateResult,
} from '@/modules/purchases/domain/repositories/purchases.repository.interface'
import type { CreatePurchaseInput } from '@/modules/purchases/http/dto/purchases.dto'
import { netLimitUsed } from '@/utils/net-limit-used'
import { type ManualClosing, resolveInvoiceCompetence } from '@/utils/resolve-invoice-competence'
import { resolveTargetPeriod } from '@/utils/resolve-target-period'

/**
 * Invoice of the first installment.
 * - Purchase: card competence (closing/due day) of the purchase date, honoring
 *   invoices closed manually before their regular closing date.
 * - Loan: purchaseDate is the 1st installment's charge date and each installment
 *   belongs to the month of its own charge date (e.g. charged every 21st →
 *   21/12/2026 counts in December/2026), regardless of the card closing day.
 */
export function resolveFirstInvoice(
  date: Date,
  card: Pick<PurchaseCard, 'dueDay' | 'closingOffsetDays'>,
  kind: CreatePurchaseInput['kind'],
  manualClosings: ManualClosing[],
): { invoiceMonth: number; invoiceYear: number } {
  if (kind === 'loan') return { invoiceMonth: date.getMonth(), invoiceYear: date.getFullYear() }
  return resolveInvoiceCompetence(date, card, manualClosings)
}

export class CreatePurchaseUseCase {
  constructor(private readonly repo: IPurchasesRepository) {}

  async execute(userId: string, data: CreatePurchaseInput): Promise<PurchaseCreateResult> {
    const card = await this.repo.findCardByOwner(data.cardId, userId)
    if (!card) throw new Error('Cartão não encontrado ou não pertence ao usuário')

    const memberIds = data.members.map(m => m.id)
    const activeMembers = await this.repo.findActiveMembers(memberIds)
    if (activeMembers.length !== memberIds.length) {
      throw new Error('Um ou mais membros foram excluídos e não podem ter novas despesas')
    }

    // Card-billed loans do not consume the card limit.
    if (data.kind !== 'loan') {
      await this.assertWithinLimit(card, data)
    }

    const [datePart] = data.purchaseDate.split('T')
    const purchaseDateResetHours = new Date(`${datePart}T00:00:00`)
    const manualClosings = data.kind === 'loan' ? [] : await this.repo.findManualClosings(card.id)
    const { invoiceMonth, invoiceYear } = resolveFirstInvoice(
      purchaseDateResetHours,
      card,
      data.kind,
      manualClosings,
    )

    return this.repo.createPurchase(
      data,
      card,
      invoiceMonth,
      invoiceYear,
      purchaseDateResetHours,
      userId,
    )
  }

  private async assertWithinLimit(card: PurchaseCard, data: CreatePurchaseInput) {
    const newPurchaseTotal = data.members.reduce((sum, m) => sum + m.amount, 0)
    const { targetMonth, targetYear } = resolveTargetPeriod(card.dueDay)
    const [unpaid, paidInAdvance] = await Promise.all([
      this.repo.getTotalUnpaid(data.cardId, targetMonth, targetYear),
      this.repo.getPaymentsTotalFromPeriod(data.cardId, targetMonth, targetYear),
    ])
    const totalUnpaid = netLimitUsed(unpaid, paidInAdvance)

    if (totalUnpaid + newPurchaseTotal > card.limit) {
      const available = card.limit - totalUnpaid
      throw new Error(
        `Limite insuficiente. Disponível: R$${(available / 100).toFixed(2)}, necessário: R$${(newPurchaseTotal / 100).toFixed(2)}`,
      )
    }
  }
}
