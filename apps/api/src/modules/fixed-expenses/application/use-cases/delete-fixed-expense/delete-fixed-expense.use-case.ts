import { FixedExpenseNotFoundError } from '@/modules/fixed-expenses/domain/errors/fixed-expenses.errors'
import type { IFixedExpensesRepository } from '@/modules/fixed-expenses/domain/repositories/fixed-expenses.repository.interface'

export class DeleteFixedExpenseUseCase {
  constructor(private readonly repo: IFixedExpensesRepository) {}

  async execute(id: string, userId: string): Promise<void> {
    const expense = await this.repo.findByIdAndUser(id, userId)
    if (!expense) throw new FixedExpenseNotFoundError()

    await this.repo.delete(id, userId)
  }
}
