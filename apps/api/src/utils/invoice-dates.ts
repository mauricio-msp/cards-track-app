export type InvoicePeriod = { month: number; year: number } // month: 0-11

/**
 * Regular closing date of an invoice: the due date of the invoice month minus the
 * card closing offset. Same rule used inside `calculateInvoiceCompetence`.
 */
export function naturalClosingDate(
  month: number,
  year: number,
  dueDay: number,
  closingOffsetDays: number,
): Date {
  const closing = new Date(year, month, dueDay, 0, 0, 0, 0)
  closing.setDate(closing.getDate() - closingOffsetDays)
  return closing
}

export function addMonths({ month, year }: InvoicePeriod, n: number): InvoicePeriod {
  const index = year * 12 + month + n
  return { month: ((index % 12) + 12) % 12, year: Math.floor(index / 12) }
}

/** Local calendar date as `YYYY-MM-DD` (same format as Postgres `date` columns). */
export function toDateOnly(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}
