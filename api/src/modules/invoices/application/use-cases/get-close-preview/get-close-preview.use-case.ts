import { CardNotFoundError } from '@/modules/cards/domain/errors/cards.errors'
import { naturalClosingOf, resolveOpenInvoice } from '@/modules/invoices/domain/open-invoice'
import type { IInvoicesRepository } from '@/modules/invoices/domain/repositories/invoices.repository.interface'
import { toDateOnly } from '@/utils/invoice-dates'

export type ClosePreview = {
  month: number
  year: number
  /** Effective closing date if closed now (today) */
  closingDate: string
  naturalClosingDate: string
  affectedPurchases: number
}

export class GetClosePreviewUseCase {
  constructor(private readonly repo: IInvoicesRepository) {}

  async execute(cardId: string, userId: string): Promise<ClosePreview> {
    const card = await this.repo.findCard(cardId, userId)
    if (!card) throw new CardNotFoundError()

    const today = new Date()
    const closings = await this.repo.findManualClosings(cardId)
    const period = resolveOpenInvoice(card, closings, today)
    const window = { from: toDateOnly(today), to: naturalClosingOf(period, card) }

    const affectedPurchases = await this.repo.countPurchasesToMove(cardId, period, window)

    return {
      ...period,
      closingDate: window.from,
      naturalClosingDate: window.to,
      affectedPurchases,
    }
  }
}
