import { CardNotFoundError } from '@/modules/cards/domain/errors/cards.errors'
import { resolveOpenInvoice } from '@/modules/invoices/domain/open-invoice'
import {
  assertPaymentDate,
  assertWithinInvoiceTotal,
  sumPayments,
} from '@/modules/invoices/domain/payments'
import type {
  IInvoicesRepository,
  InvoicePayment,
} from '@/modules/invoices/domain/repositories/invoices.repository.interface'

/**
 * Registers a partial payment on the open invoice (RF-9). The server picks the invoice:
 * payments are only accepted before it closes.
 */
export class CreateInvoicePaymentUseCase {
  constructor(private readonly repo: IInvoicesRepository) {}

  async execute(
    cardId: string,
    userId: string,
    data: { amount: number; paidAt: string },
  ): Promise<InvoicePayment> {
    const card = await this.repo.findCard(cardId, userId)
    if (!card) throw new CardNotFoundError()

    const today = new Date()
    assertPaymentDate(data.paidAt, today)

    const period = resolveOpenInvoice(card, await this.repo.findManualClosings(cardId), today)
    const [{ grossTotal, creditIn }, payments] = await Promise.all([
      this.repo.findGrossAndCredit(cardId, period),
      this.repo.findPayments(cardId, period),
    ])
    assertWithinInvoiceTotal(grossTotal, sumPayments(payments) + creditIn, data.amount)

    return this.repo.createPayment({ cardId, dueDay: card.dueDay, period, ...data })
  }
}
