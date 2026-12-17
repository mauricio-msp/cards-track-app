import type { PurchaseKind } from '@/db/schema'
import { type ManualClosing, resolveInvoiceCompetence } from '@/utils/resolve-invoice-competence'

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
  card: { dueDay: number; closingOffsetDays: number },
  kind: PurchaseKind,
  manualClosings: ManualClosing[],
): { invoiceMonth: number; invoiceYear: number } {
  if (kind === 'loan') return { invoiceMonth: date.getMonth(), invoiceYear: date.getFullYear() }
  return resolveInvoiceCompetence(date, card, manualClosings)
}
