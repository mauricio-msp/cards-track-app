import { CardNotFoundError } from '@/modules/cards/domain/errors/cards.errors'
import {
  InvoiceNotManuallyClosedError,
  InvoiceReopenBlockedError,
  InvoiceReopenWindowExpiredError,
} from '@/modules/invoices/domain/errors/invoices.errors'
import {
  isNextInvoiceClosedManually,
  naturalClosingOf,
} from '@/modules/invoices/domain/open-invoice'
import type { IInvoicesRepository } from '@/modules/invoices/domain/repositories/invoices.repository.interface'
import { type InvoicePeriod, toDateOnly } from '@/utils/invoice-dates'

export type ReopenInvoiceResult = { month: number; year: number; affectedPurchases: number }

/** Undoes a manual closing (RF-6): purchases moved by it go back to the invoice. */
export class ReopenInvoiceUseCase {
  constructor(private readonly repo: IInvoicesRepository) {}

  async execute(
    cardId: string,
    userId: string,
    period: InvoicePeriod,
  ): Promise<ReopenInvoiceResult> {
    const card = await this.repo.findCard(cardId, userId)
    if (!card) throw new CardNotFoundError()

    const invoice = await this.repo.findInvoice(cardId, period)
    if (!invoice?.closedAt) throw new InvoiceNotManuallyClosedError()

    const naturalClosing = naturalClosingOf(period, card)
    // After the natural closing the invoice is closed by its own rule: reopening changes nothing.
    if (toDateOnly(new Date()) >= naturalClosing) throw new InvoiceReopenWindowExpiredError()

    const closings = await this.repo.findManualClosings(cardId)
    if (isNextInvoiceClosedManually(period, closings)) throw new InvoiceReopenBlockedError()

    const affectedPurchases = await this.repo.reopenInvoice({
      cardId,
      dueDay: card.dueDay,
      period,
      window: { from: invoice.closedAt, to: naturalClosing },
    })

    return { ...period, affectedPurchases }
  }
}
