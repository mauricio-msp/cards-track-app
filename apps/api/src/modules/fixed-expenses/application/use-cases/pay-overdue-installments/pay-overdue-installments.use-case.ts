import { FixedExpenseNotFoundError } from '@/modules/fixed-expenses/domain/errors/fixed-expenses.errors'
import { toLocalIsoDate } from '@/modules/fixed-expenses/domain/period'
import type { IFixedExpensesRepository } from '@/modules/fixed-expenses/domain/repositories/fixed-expenses.repository.interface'

export class PayOverdueInstallmentsUseCase {
  constructor(
    private readonly repo: IFixedExpensesRepository,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async execute(id: string, userId: string): Promise<{ updated: number }> {
    const expense = await this.repo.findByIdAndUser(id, userId)
    if (!expense) throw new FixedExpenseNotFoundError()

    const now = this.now()
    const updated = await this.repo.markOverdueAsPaid(id, toLocalIsoDate(now), now)
    return { updated }
  }
}
