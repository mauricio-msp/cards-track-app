import { CardNotFoundError } from '@/modules/cards/domain/errors/cards.errors'
import {
  InvoiceNotOpenError,
  InvoicePaymentNotFoundError,
} from '@/modules/invoices/domain/errors/invoices.errors'
import { resolveOpenInvoice, samePeriod } from '@/modules/invoices/domain/open-invoice'
import {
  assertPaymentDate,
  assertWithinInvoiceTotal,
  sumPayments,
} from '@/modules/invoices/domain/payments'
import type {
  IInvoicesRepository,
  InvoicePayment,
} from '@/modules/invoices/domain/repositories/invoices.repository.interface'

/** Edits a partial payment while its invoice is still open (RF-14). */
export class UpdateInvoicePaymentUseCase {
  constructor(private readonly repo: IInvoicesRepository) {}

  async execute(
    cardId: string,
    userId: string,
    paymentId: string,
    data: { amount?: number; paidAt?: string },
  ): Promise<InvoicePayment> {
    const card = await this.repo.findCard(cardId, userId)
    if (!card) throw new CardNotFoundError()

    const payment = await this.repo.findPayment(cardId, paymentId)
    if (!payment) throw new InvoicePaymentNotFoundError()

    const today = new Date()
    const openInvoice = resolveOpenInvoice(card, await this.repo.findManualClosings(cardId), today)
    if (!samePeriod(payment, openInvoice)) throw new InvoiceNotOpenError()

    const next = { amount: data.amount ?? payment.amount, paidAt: data.paidAt ?? payment.paidAt }
    assertPaymentDate(next.paidAt, today)

    const [{ grossTotal, creditIn }, payments] = await Promise.all([
      this.repo.findGrossAndCredit(cardId, openInvoice),
      this.repo.findPayments(cardId, openInvoice),
    ])
    const others = payments.filter(p => p.id !== paymentId)
    assertWithinInvoiceTotal(grossTotal, sumPayments(others) + creditIn, next.amount)

    return this.repo.updatePayment(paymentId, next)
  }
}
