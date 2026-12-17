import {
  FixedExpenseKindChangeNotAllowedError,
  FixedExpenseMemberNotFoundError,
  FixedExpenseNotFoundError,
} from '@/modules/fixed-expenses/domain/errors/fixed-expenses.errors'
import { toLocalIsoDate } from '@/modules/fixed-expenses/domain/period'
import type { IFixedExpensesRepository } from '@/modules/fixed-expenses/domain/repositories/fixed-expenses.repository.interface'
import { switchToFixed, switchToVariable } from '@/modules/fixed-expenses/domain/schedule'
import type { UpdateFixedExpenseInput } from '@/modules/fixed-expenses/http/dto/fixed-expenses.dto'

export class UpdateFixedExpenseUseCase {
  constructor(
    private readonly repo: IFixedExpensesRepository,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async execute(id: string, userId: string, data: UpdateFixedExpenseInput): Promise<void> {
    const expense = await this.repo.findByIdAndUser(id, userId)
    if (!expense) throw new FixedExpenseNotFoundError()

    const { variableAmount, ...details } = data
    const switching = variableAmount !== undefined && variableAmount !== expense.variableAmount
    // Only recurring bills switch between fixed and variable; installments keep their kind. Sending
    // the mode an expense already has (e.g. variableAmount: false on an installment) is a no-op.
    if (switching && expense.kind !== 'recurring') throw new FixedExpenseKindChangeNotAllowedError()

    if (details.memberId) {
      const member = await this.repo.findOwnedActiveMember(details.memberId, userId)
      if (!member) throw new FixedExpenseMemberNotFoundError()
    }

    if (switching) {
      const updates = variableAmount
        ? switchToVariable(expense.installments, toLocalIsoDate(this.now()))
        : switchToFixed(expense.installments)
      // Name/member edits go in the same transaction so a failed switch leaves nothing half-saved
      await this.repo.applyKindSwitch(id, { ...details, variableAmount }, updates)
      return
    }

    if (details.name !== undefined || details.memberId !== undefined) {
      await this.repo.update(id, userId, details)
    }
  }
}
