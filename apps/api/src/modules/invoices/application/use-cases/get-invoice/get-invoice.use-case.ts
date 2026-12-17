import { CardNotFoundError } from '@/modules/cards/domain/errors/cards.errors'
import { computeInvoiceStatus, type InvoiceStatus } from '@/modules/invoices/domain/invoice-status'
import {
  isNextInvoiceClosedManually,
  naturalClosingOf,
  resolveOpenInvoice,
  samePeriod,
} from '@/modules/invoices/domain/open-invoice'
import { sumPayments } from '@/modules/invoices/domain/payments'
import type { IInvoicesRepository } from '@/modules/invoices/domain/repositories/invoices.repository.interface'
import { toDateOnly } from '@/utils/invoice-dates'
import { resolveTargetPeriod } from '@/utils/resolve-target-period'

export type InvoicePaymentView = { id: string; amount: number; paidAt: string }

export type InvoiceView = {
  month: number
  year: number
  status: InvoiceStatus
  dueDate: string
  closingDate: string
  naturalClosingDate: string
  closedManually: boolean
  grossTotal: number
  paymentsTotal: number
  netTotal: number
  /** Excess paid on earlier invoices, applied to this one */
  creditIn: number
  /** Excess paid beyond this invoice, carried to the next one */
  creditOut: number
  payments: InvoicePaymentView[]
  canClose: boolean
  canReopen: boolean
  canAddPayment: boolean
  /** Payments can be edited/deleted while their invoice is the open one (RF-14) */
  canEditPayments: boolean
}

export class GetInvoiceUseCase {
  constructor(private readonly repo: IInvoicesRepository) {}

  async execute(
    cardId: string,
    userId: string,
    month?: number,
    year?: number,
  ): Promise<InvoiceView> {
    const card = await this.repo.findCard(cardId, userId)
    if (!card) throw new CardNotFoundError()

    const { targetMonth, targetYear } = resolveTargetPeriod(card.dueDay, month, year)
    const period = { month: targetMonth, year: targetYear }
    const today = new Date()

    const [closings, invoice, { grossTotal, creditIn }, paymentRows] = await Promise.all([
      this.repo.findManualClosings(cardId),
      this.repo.findInvoice(cardId, period),
      this.repo.findGrossAndCredit(cardId, period),
      this.repo.findPayments(cardId, period),
    ])

    const payments: InvoicePaymentView[] = paymentRows.map(({ id, amount, paidAt }) => ({
      id,
      amount,
      paidAt,
    }))
    const paymentsTotal = sumPayments(payments)
    // Own payments plus credit rolled over from earlier invoices settle this one
    const settledBy = paymentsTotal + creditIn
    const closedAt = invoice?.closedAt ?? null

    const status = computeInvoiceStatus({
      ...period,
      card,
      closedAt,
      grossTotal,
      paymentsTotal: settledBy,
      today,
    })

    const isOpenInvoice = samePeriod(period, resolveOpenInvoice(card, closings, today))
    const beforeNaturalClosing = toDateOnly(today) < naturalClosingOf(period, card)

    return {
      ...period,
      ...status,
      grossTotal,
      paymentsTotal,
      // The gross total may drop after a payment (purchase deleted, manual closing moved
      // purchases): the excess becomes credit for the next invoice, never a negative total.
      netTotal: Math.max(0, grossTotal - settledBy),
      creditIn,
      creditOut: Math.max(0, settledBy - grossTotal),
      payments,
      canClose: isOpenInvoice,
      canReopen:
        closedAt !== null && beforeNaturalClosing && !isNextInvoiceClosedManually(period, closings),
      canAddPayment: isOpenInvoice && grossTotal > settledBy,
      canEditPayments: isOpenInvoice,
    }
  }
}
