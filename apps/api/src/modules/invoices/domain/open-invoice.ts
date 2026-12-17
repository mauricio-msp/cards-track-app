import {
  addMonths,
  type InvoicePeriod,
  naturalClosingDate,
  toDateOnly,
} from '@/utils/invoice-dates'
import { type ManualClosing, resolveInvoiceCompetence } from '@/utils/resolve-invoice-competence'

type Card = { dueDay: number; closingOffsetDays: number }

export function naturalClosingOf(period: InvoicePeriod, card: Card): string {
  return toDateOnly(
    naturalClosingDate(period.month, period.year, card.dueDay, card.closingOffsetDays),
  )
}

/** Invoice receiving purchases made today, honoring manual closings. */
export function resolveOpenInvoice(
  card: Card,
  closings: ManualClosing[],
  today: Date,
): InvoicePeriod {
  const { invoiceMonth, invoiceYear } = resolveInvoiceCompetence(today, card, closings)
  return { month: invoiceMonth, year: invoiceYear }
}

export const samePeriod = (a: InvoicePeriod, b: InvoicePeriod) =>
  a.month === b.month && a.year === b.year

/**
 * Reopening an invoice must be exact: purchases it pushed forward may have been pushed
 * again by a manual closing of the next invoice, so that one must be reopened first.
 */
export const isNextInvoiceClosedManually = (period: InvoicePeriod, closings: ManualClosing[]) =>
  closings.some(c => samePeriod(c, addMonths(period, 1)))
