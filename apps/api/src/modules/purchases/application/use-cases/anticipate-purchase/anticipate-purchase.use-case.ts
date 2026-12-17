import {
  CardDoesNotSupportAnticipationError,
  InvalidAnticipateInstallmentError,
  InvalidPaidAmountError,
  NoUnpaidInstallmentsError,
  PurchaseNotFoundError,
  PurchaseSharedBetweenMembersError,
} from '@/modules/purchases/domain/errors/purchases.errors'
import type { IPurchasesRepository } from '@/modules/purchases/domain/repositories/purchases.repository.interface'
import type { AnticipatePurchaseInput } from '@/modules/purchases/http/dto/purchases.dto'
import { resolveInvoiceCompetence } from '@/utils/resolve-invoice-competence'
import { splitPaidAmount } from '@/utils/split-paid-amount'

export type AnticipatePurchaseResult = {
  /** What lands on the current invoice: paidAmount when given, else the full value. */
  anticipatedAmount: number
  installmentsAnticipated: number
  /** Sum of the anticipated installments before any discount. */
  fullAmount: number
  discount: number
}

const brl = (cents: number) =>
  (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

function assertValidPaidAmount(paidAmount: number, fullAmount: number, count: number) {
  if (paidAmount > fullAmount) {
    throw new InvalidPaidAmountError(
      `Valor pago (${brl(paidAmount)}) não pode ser maior que o total das parcelas (${brl(fullAmount)})`,
    )
  }
  // Every anticipated installment must keep at least 1 cent after the split.
  if (paidAmount < count) {
    throw new InvalidPaidAmountError(
      `Valor pago (${brl(paidAmount)}) é baixo demais para ${count} parcela(s)`,
    )
  }
}

export class AnticipatePurchaseUseCase {
  constructor(private readonly repo: IPurchasesRepository) {}

  async execute(
    pmId: string,
    userId: string,
    data: AnticipatePurchaseInput,
  ): Promise<AnticipatePurchaseResult> {
    const { anticipateCount, paidAmount } = data

    const pm = await this.repo.findPurchaseMemberWithCard(pmId, userId)
    if (!pm) throw new PurchaseNotFoundError()

    if (pm.card.anticipationMode === 'none') throw new CardDoesNotSupportAnticipationError()

    const count = await this.repo.countPurchaseMembers(pm.purchaseId)
    if (count > 1) throw new PurchaseSharedBetweenMembersError()

    const manualClosings = await this.repo.findManualClosings(pm.cardId)
    const { invoiceMonth, invoiceYear } = resolveInvoiceCompetence(
      new Date(),
      pm.card,
      manualClosings,
    )

    const candidates = await this.repo.findUnpaidFutureInstallments(pmId, invoiceMonth, invoiceYear)
    if (candidates.length === 0) throw new NoUnpaidInstallmentsError()

    if (anticipateCount > candidates.length) {
      throw new InvalidAnticipateInstallmentError(
        `Não é possível antecipar ${anticipateCount} parcelas. Disponíveis: ${candidates.length}`,
      )
    }

    // candidates come ordered by number ASC.
    const selected =
      pm.card.anticipationMode === 'tail'
        ? [...candidates].reverse().slice(0, anticipateCount)
        : candidates.slice(0, anticipateCount)

    const fullAmount = selected.reduce((sum, s) => sum + s.amount, 0)
    if (paidAmount !== undefined) assertValidPaidAmount(paidAmount, fullAmount, selected.length)

    await this.repo.relocateInstallmentsToCurrentInvoice({
      purchaseMemberId: pmId,
      installmentIds: selected.map(s => s.id),
      cardId: pm.cardId,
      invoiceMonth,
      invoiceYear,
      dueDay: pm.card.dueDay,
      paidAmounts: paidAmount !== undefined ? splitPaidAmount(paidAmount, selected) : undefined,
    })

    await this.repo.markPurchaseMemberAnticipated(pmId)

    const anticipatedAmount = paidAmount ?? fullAmount
    return {
      anticipatedAmount,
      installmentsAnticipated: anticipateCount,
      fullAmount,
      discount: fullAmount - anticipatedAmount,
    }
  }
}
