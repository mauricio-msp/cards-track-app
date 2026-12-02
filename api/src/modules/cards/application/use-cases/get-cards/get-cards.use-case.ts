import type { ICardsRepository } from '@/modules/cards/domain/repositories/cards.repository.interface'
import type { CardListItem } from '@/modules/cards/http/dto/cards.dto'
import { computeInvoiceStatus } from '@/modules/invoices/domain/invoice-status'
import { resolveTargetPeriod } from '@/utils/resolve-target-period'

export class GetCardsUseCase {
  constructor(private readonly repo: ICardsRepository) {}

  /** Cards with the status of their current invoice (the next one to be due) — RF-20. */
  async execute(userId: string): Promise<CardListItem[]> {
    const cards = await this.repo.findAll(userId)
    const today = new Date()

    return Promise.all(
      cards.map(async card => {
        const { targetMonth, targetYear } = resolveTargetPeriod(card.dueDay)
        const snapshot = await this.repo.findInvoiceSnapshot(card.id, targetMonth, targetYear)
        const { status, closingDate, closedManually } = computeInvoiceStatus({
          month: targetMonth,
          year: targetYear,
          card,
          today,
          ...snapshot,
        })
        return { ...card, currentInvoice: { status, closingDate, closedManually } }
      }),
    )
  }
}
