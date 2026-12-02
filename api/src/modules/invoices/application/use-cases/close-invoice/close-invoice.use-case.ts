import { CardNotFoundError } from '@/modules/cards/domain/errors/cards.errors'
import { InvoiceNotOpenError } from '@/modules/invoices/domain/errors/invoices.errors'
import { naturalClosingOf, resolveOpenInvoice } from '@/modules/invoices/domain/open-invoice'
import type { IInvoicesRepository } from '@/modules/invoices/domain/repositories/invoices.repository.interface'
import { toDateOnly } from '@/utils/invoice-dates'

export type CloseInvoiceResult = {
  month: number
  year: number
  closedAt: string
  affectedPurchases: number
}

/**
 * Closes the open invoice today (RF-1, RF-2). The open invoice is, by construction,
 * one whose natural closing is still ahead (RF-8): once an invoice closes — by its
 * rule or manually — purchases made today already resolve to the next one.
 */
export class CloseInvoiceUseCase {
  constructor(private readonly repo: IInvoicesRepository) {}

  async execute(cardId: string, userId: string): Promise<CloseInvoiceResult> {
    const card = await this.repo.findCard(cardId, userId)
    if (!card) throw new CardNotFoundError()

    const today = new Date()
    const closings = await this.repo.findManualClosings(cardId)
    const period = resolveOpenInvoice(card, closings, today)
    const window = { from: toDateOnly(today), to: naturalClosingOf(period, card) }
    // Unreachable while competence keeps sending `date >= closing` to the next invoice;
    // guards RF-8 if that rule ever changes.
    if (window.from >= window.to) throw new InvoiceNotOpenError()

    const affectedPurchases = await this.repo.closeInvoice({
      cardId,
      dueDay: card.dueDay,
      period,
      window,
    })

    return { ...period, closedAt: window.from, affectedPurchases }
  }
}
