import {
  FixedExpenseMemberNotFoundError,
  FixedExpenseNotFoundError,
} from '@/modules/fixed-expenses/domain/errors/fixed-expenses.errors'
import type { IFixedExpensesRepository } from '@/modules/fixed-expenses/domain/repositories/fixed-expenses.repository.interface'
import type { UpdateFixedExpenseInput } from '@/modules/fixed-expenses/http/dto/fixed-expenses.dto'

export class UpdateFixedExpenseUseCase {
  constructor(private readonly repo: IFixedExpensesRepository) {}

  async execute(id: string, userId: string, data: UpdateFixedExpenseInput): Promise<void> {
    const expense = await this.repo.findByIdAndUser(id, userId)
    if (!expense) throw new FixedExpenseNotFoundError()

    if (data.memberId) {
      const member = await this.repo.findOwnedActiveMember(data.memberId, userId)
      if (!member) throw new FixedExpenseMemberNotFoundError()
    }

    await this.repo.update(id, userId, data)
  }
}
