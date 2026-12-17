import { assertWithinCardLimit } from '@/modules/purchases/application/services/assert-within-card-limit'
import { resolveFirstInvoice } from '@/modules/purchases/domain/first-invoice'
import type {
  IPurchasesRepository,
  PurchaseCreateResult,
} from '@/modules/purchases/domain/repositories/purchases.repository.interface'
import type { CreatePurchaseInput } from '@/modules/purchases/http/dto/purchases.dto'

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
      await assertWithinCardLimit(this.repo, card, {
        newTotal: data.members.reduce((sum, m) => sum + m.amount, 0),
      })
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
}
