import {
  CardHasActivePurchasesError,
  CardNotFoundError,
} from '@/modules/cards/domain/errors/cards.errors'
import type { ICardsRepository } from '@/modules/cards/domain/repositories/cards.repository.interface'
import { resolveTargetPeriod } from '@/utils/resolve-target-period'

export class DeleteCardUseCase {
  constructor(private readonly repo: ICardsRepository) {}

  async execute(id: string, userId: string): Promise<void> {
    const card = await this.repo.findById(id, userId)

    if (!card) throw new CardNotFoundError()

    // Installments carry no reliable paid flag, so "active debt" means anything
    // still to be billed: the current invoice period or later ones.
    const { targetMonth, targetYear } = resolveTargetPeriod(card.dueDay)
    const hasPendingInstallments = await this.repo.hasInstallmentsFromPeriod(
      id,
      targetMonth,
      targetYear,
    )

    if (hasPendingInstallments) throw new CardHasActivePurchasesError()

    return this.repo.softDelete(id)
  }
}
