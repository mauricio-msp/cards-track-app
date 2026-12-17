import { computeInvoiceStatus, type InvoiceStatus } from '@/modules/invoices/domain/invoice-status'
import { computeEditLock, type EditLock } from '@/modules/purchases/domain/edit-lock'
import type {
  IPurchasesRepository,
  PurchaseForEdit,
} from '@/modules/purchases/domain/repositories/purchases.repository.interface'

type Installment = PurchaseForEdit['installments'][number]

const periodKey = (month: number, year: number) => `${year}-${month}`

/**
 * Edit lock of a loaded purchase. Each invoice holding one of its installments gets the
 * same derived status the invoice screen shows (manual closing, payments plus credit
 * rolled over from earlier invoices). Shared by the edit context and the update.
 */
export async function resolveEditLock(
  repo: Pick<IPurchasesRepository, 'findInvoiceBalance'>,
  purchase: PurchaseForEdit,
  today: Date,
): Promise<EditLock> {
  const anticipatedSplit = purchase.members.some(m => m.anticipatedAt !== null)
  const anticipated = anticipatedSplit || purchase.installments.some(i => i.anticipatedAt !== null)
  // Anticipation is the top reason: no invoice status can change the result.
  if (anticipated) return computeEditLock([{ paidAt: null, anticipated, invoiceStatus: 'open' }])

  const periods = new Map<string, Pick<Installment, 'month' | 'year' | 'invoiceClosedAt'>>()
  for (const { month, year, invoiceClosedAt } of purchase.installments) {
    periods.set(periodKey(month, year), { month, year, invoiceClosedAt })
  }

  const statuses = await Promise.all(
    [...periods].map(async ([key, { month, year, invoiceClosedAt }]) => {
      const { grossTotal, paymentsTotal, creditIn } = await repo.findInvoiceBalance(
        purchase.cardId,
        { month, year },
      )
      const { status } = computeInvoiceStatus({
        month,
        year,
        card: purchase.card,
        closedAt: invoiceClosedAt,
        grossTotal,
        paymentsTotal: paymentsTotal + creditIn,
        today,
      })
      return [key, status] as const
    }),
  )
  const statusByPeriod = new Map<string, InvoiceStatus>(statuses)

  return computeEditLock(
    purchase.installments.map(i => {
      const status = statusByPeriod.get(periodKey(i.month, i.year))
      if (!status) throw new Error(`Missing invoice status for ${i.month + 1}/${i.year}`)
      return { paidAt: i.paidAt, anticipated: false, invoiceStatus: status }
    }),
  )
}
