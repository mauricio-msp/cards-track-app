import { recurringHorizon, toLocalIsoDate } from '@/modules/fixed-expenses/domain/period'
import type { IFixedExpensesRepository } from '@/modules/fixed-expenses/domain/repositories/fixed-expenses.repository.interface'
import { pendingEstimates } from '@/modules/fixed-expenses/domain/schedule'
import type { PendingEstimateView } from '@/modules/fixed-expenses/http/dto/fixed-expenses.dto'

/** Variable-amount bills still estimated that are due soon or overdue: the user should confirm. */
export class GetPendingEstimatesUseCase {
  constructor(
    private readonly repo: IFixedExpensesRepository,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async execute(userId: string): Promise<PendingEstimateView[]> {
    const now = this.now()
    await this.repo.extendRecurring(userId, recurringHorizon(now))
    const expenses = await this.repo.findAllByUser(userId)
    return pendingEstimates(expenses, toLocalIsoDate(now))
  }
}
