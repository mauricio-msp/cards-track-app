import { CardNotFoundError } from '@/modules/cards/domain/errors/cards.errors'
import {
  InvoiceNotOpenError,
  InvoicePaymentNotFoundError,
} from '@/modules/invoices/domain/errors/invoices.errors'
import { resolveOpenInvoice, samePeriod } from '@/modules/invoices/domain/open-invoice'
import type { IInvoicesRepository } from '@/modules/invoices/domain/repositories/invoices.repository.interface'

/** Removes a partial payment while its invoice is still open (RF-14). */
export class DeleteInvoicePaymentUseCase {
  constructor(private readonly repo: IInvoicesRepository) {}

  async execute(cardId: string, userId: string, paymentId: string): Promise<void> {
    const card = await this.repo.findCard(cardId, userId)
    if (!card) throw new CardNotFoundError()

    const payment = await this.repo.findPayment(cardId, paymentId)
    if (!payment) throw new InvoicePaymentNotFoundError()

    const openInvoice = resolveOpenInvoice(
      card,
      await this.repo.findManualClosings(cardId),
      new Date(),
    )
    if (!samePeriod(payment, openInvoice)) throw new InvoiceNotOpenError()

    await this.repo.deletePayment(paymentId)
  }
}
