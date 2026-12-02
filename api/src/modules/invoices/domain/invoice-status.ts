import { naturalClosingDate, toDateOnly } from '@/utils/invoice-dates'

export type InvoiceStatus = 'open' | 'closed' | 'paid'

export type InvoiceStatusInput = {
  month: number // 0-11
  year: number
  card: { dueDay: number; closingOffsetDays: number }
  /** Manual closing date (YYYY-MM-DD) or null when the invoice follows the card rule */
  closedAt: string | null
  grossTotal: number // cents
  paymentsTotal: number // cents
  today: Date
}

export type InvoiceStatusResult = {
  status: InvoiceStatus
  dueDate: string
  /** Effective closing date: manual when present, otherwise the natural one */
  closingDate: string
  naturalClosingDate: string
  closedManually: boolean
}

/**
 * Derives the invoice status (never persisted):
 * - paid: due date has passed (same premise the card limit already uses) or partial
 *   payments cover a non-empty gross total;
 * - closed: effective closing date reached;
 * - open: otherwise.
 */
export function computeInvoiceStatus(input: InvoiceStatusInput): InvoiceStatusResult {
  const { month, year, card, closedAt, grossTotal, paymentsTotal, today } = input

  const dueDate = toDateOnly(new Date(year, month, card.dueDay))
  const natural = toDateOnly(naturalClosingDate(month, year, card.dueDay, card.closingOffsetDays))
  const closingDate = closedAt ?? natural
  const day = toDateOnly(today)

  const isPaid = day > dueDate || (grossTotal > 0 && paymentsTotal >= grossTotal)
  const status: InvoiceStatus = isPaid ? 'paid' : day >= closingDate ? 'closed' : 'open'

  return {
    status,
    dueDate,
    closingDate,
    naturalClosingDate: natural,
    closedManually: closedAt !== null,
  }
}
