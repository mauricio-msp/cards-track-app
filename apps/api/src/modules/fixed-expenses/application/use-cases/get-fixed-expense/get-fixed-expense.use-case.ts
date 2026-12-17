import { toInstallmentView, toSummary } from '@/modules/fixed-expenses/application/mappers'
import { FixedExpenseNotFoundError } from '@/modules/fixed-expenses/domain/errors/fixed-expenses.errors'
import { recurringHorizon } from '@/modules/fixed-expenses/domain/period'
import type { IFixedExpensesRepository } from '@/modules/fixed-expenses/domain/repositories/fixed-expenses.repository.interface'
import type {
  FixedExpenseSummary,
  InstallmentView,
} from '@/modules/fixed-expenses/http/dto/fixed-expenses.dto'

export class GetFixedExpenseUseCase {
  constructor(
    private readonly repo: IFixedExpensesRepository,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async execute(
    id: string,
    userId: string,
  ): Promise<{ fixedExpense: FixedExpenseSummary; installments: InstallmentView[] }> {
    // Recurring bills are generated on demand up to the horizon before reading
    await this.repo.extendRecurring(userId, recurringHorizon(this.now()))
    const expense = await this.repo.findByIdAndUser(id, userId)
    if (!expense) throw new FixedExpenseNotFoundError()

    return {
      fixedExpense: toSummary(expense),
      // Repository returns installments ordered by number
      installments: expense.installments.map(toInstallmentView),
    }
  }
}
