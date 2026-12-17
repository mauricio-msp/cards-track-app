import type { DateWindow } from '@/modules/invoices/domain/reallocation'
import type { InvoicePeriod } from '@/utils/invoice-dates'
import type { ManualClosing } from '@/utils/resolve-invoice-competence'

export type InvoiceCard = { id: string; dueDay: number; closingOffsetDays: number }

export type InvoiceRecord = { id: string; closedAt: string | null }

export type InvoicePayment = { id: string; amount: number; paidAt: string }

/** Payment with the period of the invoice it belongs to */
export type InvoicePaymentWithPeriod = InvoicePayment & InvoicePeriod

export type ReallocationParams = {
  cardId: string
  /** Card due day, used when a target invoice row must be created */
  dueDay: number
  /** Invoice being closed / reopened */
  period: InvoicePeriod
  /** Purchase dates affected: [manual closing day, natural closing day) */
  window: DateWindow
}

export interface IInvoicesRepository {
  findCard(cardId: string, userId: string): Promise<InvoiceCard | null>
  findManualClosings(cardId: string): Promise<ManualClosing[]>
  findInvoice(cardId: string, period: InvoicePeriod): Promise<InvoiceRecord | null>
  /**
   * Gross invoice total (cents) and the credit it receives from earlier invoices paid
   * beyond their (since reduced) total — bank-like roll-over.
   */
  findGrossAndCredit(
    cardId: string,
    period: InvoicePeriod,
  ): Promise<{ grossTotal: number; creditIn: number }>
  /** Purchases of `period` that closing it on `window.from` would move to the next invoice */
  countPurchasesToMove(cardId: string, period: InvoicePeriod, window: DateWindow): Promise<number>
  /**
   * Sets `closed_at = window.from` on the invoice and moves the purchases in the window
   * (non-anticipated installments) one invoice forward, atomically. Returns how many moved.
   */
  closeInvoice(params: ReallocationParams): Promise<number>
  /**
   * Clears `closed_at` and moves back the purchases of the next invoice dated in the
   * window one invoice backward, atomically. Returns how many moved.
   */
  reopenInvoice(params: ReallocationParams): Promise<number>

  // partial payments
  findPayments(cardId: string, period: InvoicePeriod): Promise<InvoicePayment[]>
  /** Payment of an invoice of this card, or null */
  findPayment(cardId: string, paymentId: string): Promise<InvoicePaymentWithPeriod | null>
  /** Creates the payment on the period's invoice (creating the invoice row if missing) */
  createPayment(params: {
    cardId: string
    dueDay: number
    period: InvoicePeriod
    amount: number
    paidAt: string
  }): Promise<InvoicePayment>
  updatePayment(
    paymentId: string,
    data: { amount: number; paidAt: string },
  ): Promise<InvoicePayment>
  deletePayment(paymentId: string): Promise<void>
}
