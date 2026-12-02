import { calculateInvoiceCompetence } from './calculate-invoice-competence'
import { addMonths, type InvoicePeriod, toDateOnly } from './invoice-dates'

/** An invoice closed manually on `closedAt` (YYYY-MM-DD), before its regular closing date. */
export type ManualClosing = InvoicePeriod & { closedAt: string }

/**
 * Invoice a date belongs to, honoring manual closings: when the invoice the date
 * would naturally fall into was closed manually on or before that date, the date
 * moves to the next invoice (repeating while that one is also closed).
 * Without manual closings the result equals `calculateInvoiceCompetence`.
 */
export function resolveInvoiceCompetence(
  date: Date,
  card: { dueDay: number; closingOffsetDays: number },
  closings: ManualClosing[],
): { invoiceMonth: number; invoiceYear: number } {
  const natural = calculateInvoiceCompetence(date, card.dueDay, card.closingOffsetDays)
  let period: InvoicePeriod = { month: natural.invoiceMonth, year: natural.invoiceYear }
  const day = toDateOnly(date)

  for (;;) {
    const closing = closings.find(c => c.month === period.month && c.year === period.year)
    if (!closing || day < closing.closedAt) break
    period = addMonths(period, 1)
  }

  return { invoiceMonth: period.month, invoiceYear: period.year }
}
