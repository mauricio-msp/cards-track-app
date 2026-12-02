import {
  AnticipatedInstallmentPaidError,
  AnticipationInvoiceClosedError,
  NoAnticipatedInstallmentsError,
  PurchaseNotFoundError,
} from '@/modules/purchases/domain/errors/purchases.errors'
import type { IPurchasesRepository } from '@/modules/purchases/domain/repositories/purchases.repository.interface'
import { resolveInvoiceCompetence } from '@/utils/resolve-invoice-competence'

const toMonthIndex = (month: number, year: number) => year * 12 + month

export class RevertAnticipationUseCase {
  constructor(private readonly repo: IPurchasesRepository) {}

  async execute(
    pmId: string,
    userId: string,
  ): Promise<{ installmentsReverted: number; revertedAmount: number }> {
    const pm = await this.repo.findPurchaseMemberWithCard(pmId, userId)
    if (!pm) throw new PurchaseNotFoundError()

    const anticipated = await this.repo.findAnticipatedInstallments(pmId)
    if (anticipated.length === 0) throw new NoAnticipatedInstallmentsError()

    if (anticipated.some(i => i.paidAt)) throw new AnticipatedInstallmentPaidError()

    // invoices.status is not maintained, so "closed" means the invoice holding the
    // anticipated installments is before the current open competence (which already
    // accounts for invoices closed manually).
    const manualClosings = await this.repo.findManualClosings(pm.cardId)
    const { invoiceMonth, invoiceYear } = resolveInvoiceCompetence(
      new Date(),
      pm.card,
      manualClosings,
    )
    const current = toMonthIndex(invoiceMonth, invoiceYear)
    if (anticipated.some(i => toMonthIndex(i.invoiceMonth, i.invoiceYear) < current)) {
      throw new AnticipationInvoiceClosedError()
    }

    // Installments go back at their full value, even if anticipated with a discount.
    const { count, restoredAmount } = await this.repo.revertPurchaseMemberAnticipations(pmId)

    return { installmentsReverted: count, revertedAmount: restoredAmount }
  }
}
