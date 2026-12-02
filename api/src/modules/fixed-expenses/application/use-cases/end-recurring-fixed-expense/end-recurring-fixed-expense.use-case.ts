import {
  FixedExpenseNotFoundError,
  FixedExpenseNotRecurringError,
} from '@/modules/fixed-expenses/domain/errors/fixed-expenses.errors'
import type { IFixedExpensesRepository } from '@/modules/fixed-expenses/domain/repositories/fixed-expenses.repository.interface'
import type { EndRecurringInput } from '@/modules/fixed-expenses/http/dto/fixed-expenses.dto'

/** Cancels a recurring bill (e.g. internet): keeps months due until lastDueDate, drops later unpaid ones. */
export class EndRecurringFixedExpenseUseCase {
  constructor(private readonly repo: IFixedExpensesRepository) {}

  async execute(id: string, userId: string, data: EndRecurringInput): Promise<void> {
    const expense = await this.repo.findByIdAndUser(id, userId)
    if (!expense) throw new FixedExpenseNotFoundError()
    if (expense.kind !== 'recurring') throw new FixedExpenseNotRecurringError()

    await this.repo.endRecurring(id, data.lastDueDate)
  }
}
