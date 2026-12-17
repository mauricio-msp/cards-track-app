import { toSummary } from '@/modules/fixed-expenses/application/mappers'
import { recurringHorizon } from '@/modules/fixed-expenses/domain/period'
import type { IFixedExpensesRepository } from '@/modules/fixed-expenses/domain/repositories/fixed-expenses.repository.interface'
import type { FixedExpenseSummary } from '@/modules/fixed-expenses/http/dto/fixed-expenses.dto'

export class GetFixedExpensesUseCase {
  constructor(
    private readonly repo: IFixedExpensesRepository,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async execute(userId: string): Promise<FixedExpenseSummary[]> {
    // Recurring bills are generated on demand up to the horizon before reading
    await this.repo.extendRecurring(userId, recurringHorizon(this.now()))
    const expenses = await this.repo.findAllByUser(userId)
    return expenses.map(toSummary)
  }
}
