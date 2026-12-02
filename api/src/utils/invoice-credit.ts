import { addMonths, type InvoicePeriod } from './invoice-dates'

export type InvoiceBalance = InvoicePeriod & {
  grossTotal: number
  /** Partial payments registered on this invoice */
  paymentsTotal: number
  /** Excess paid on earlier invoices, applied to this one */
  creditIn: number
  /** Excess left after settling this invoice, carried to the next one */
  creditOut: number
  /** What is still left to pay: gross − payments − credit received, never negative */
  netTotal: number
}

const index = ({ month, year }: InvoicePeriod) => year * 12 + month

/**
 * Bank-like credit roll-over: what was paid beyond an invoice (its gross dropped after
 * the payment — manual closing, deleted purchase) settles the next invoices.
 * `invoices` must be consecutive periods of one card, oldest first.
 */
export function rollInvoiceCredits(
  invoices: (InvoicePeriod & { grossTotal: number; paymentsTotal: number })[],
): InvoiceBalance[] {
  let carry = 0
  return invoices.map(invoice => {
    const available = invoice.paymentsTotal + carry
    const settled = Math.min(available, invoice.grossTotal)
    const balance = {
      ...invoice,
      creditIn: carry,
      creditOut: available - settled,
      netTotal: invoice.grossTotal - settled,
    }
    carry = balance.creditOut
    return balance
  })
}

/**
 * Balance of `target`, rolling credits from the first invoice with payments up to it.
 * Missing periods count as zero gross / zero payments.
 */
export function invoiceBalanceFor(
  target: InvoicePeriod,
  payments: (InvoicePeriod & { paymentsTotal: number })[],
  grossTotals: (InvoicePeriod & { grossTotal: number })[],
): InvoiceBalance {
  const relevant = payments.filter(p => index(p) <= index(target) && p.paymentsTotal > 0)
  const first = relevant.reduce((min, p) => Math.min(min, index(p)), index(target))

  const periods: (InvoicePeriod & { grossTotal: number; paymentsTotal: number })[] = []
  for (let i = first; i <= index(target); i++) {
    const period = addMonths(target, i - index(target))
    periods.push({
      ...period,
      grossTotal: grossTotals.find(g => index(g) === i)?.grossTotal ?? 0,
      paymentsTotal: relevant.find(p => index(p) === i)?.paymentsTotal ?? 0,
    })
  }

  return rollInvoiceCredits(periods).at(-1) as InvoiceBalance
}
