import {
  InvalidPaymentDateError,
  PaymentExceedsInvoiceTotalError,
} from '@/modules/invoices/domain/errors/invoices.errors'
import { toDateOnly } from '@/utils/invoice-dates'

export const sumPayments = (payments: { amount: number }[]) =>
  payments.reduce((sum, p) => sum + p.amount, 0)

/** A partial payment can't be dated after today (RF-9). */
export function assertPaymentDate(paidAt: string, today: Date) {
  if (paidAt > toDateOnly(today)) throw new InvalidPaymentDateError()
}

/**
 * Payments of an invoice can't add up to more than its gross total (RF-12).
 * `alreadySettled` = other payments of the invoice + credit received from earlier ones.
 */
export function assertWithinInvoiceTotal(
  grossTotal: number,
  alreadySettled: number,
  amount: number,
) {
  const available = Math.max(0, grossTotal - alreadySettled)
  if (amount > available) throw new PaymentExceedsInvoiceTotalError(available)
}
