import type { InvoiceStatus } from '@/modules/invoices/domain/invoice-status'

/** Why the financial fields of a purchase cannot be edited. */
export type EditLockReason = 'anticipated' | 'invoice_paid' | 'invoice_closed'

export type EditLock = {
  /** True when value, date, installments or members cannot change (RF-18, RF-20). */
  financialLocked: boolean
  reason: EditLockReason | null
}

export type InstallmentLockInput = {
  paidAt: Date | null
  /** Moved by an anticipation (installment or member split flagged). */
  anticipated: boolean
  invoiceStatus: InvoiceStatus
}

/**
 * Financial edits rebuild every installment, so a single installment that is
 * anticipated, paid or billed in a closed invoice locks them all. When several apply,
 * the reason shown is the most specific: anticipated, then paid, then closed.
 */
export function computeEditLock(installments: InstallmentLockInput[]): EditLock {
  const reason: EditLockReason | null = installments.some(i => i.anticipated)
    ? 'anticipated'
    : installments.some(i => i.paidAt !== null || i.invoiceStatus === 'paid')
      ? 'invoice_paid'
      : installments.some(i => i.invoiceStatus === 'closed')
        ? 'invoice_closed'
        : null

  return { financialLocked: reason !== null, reason }
}
