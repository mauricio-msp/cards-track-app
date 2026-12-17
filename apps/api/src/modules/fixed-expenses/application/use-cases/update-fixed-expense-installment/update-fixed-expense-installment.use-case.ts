import {
  FixedExpenseDueDateChangeNotAllowedError,
  FixedExpenseInstallmentNotFoundError,
  FixedExpenseNotFoundError,
} from '@/modules/fixed-expenses/domain/errors/fixed-expenses.errors'
import type {
  IFixedExpensesRepository,
  InstallmentPatch,
} from '@/modules/fixed-expenses/domain/repositories/fixed-expenses.repository.interface'
import {
  type EstimatePropagation,
  type InstallmentAmountUpdate,
  propagateEstimate,
  propagateRecurring,
  reestimateVariable,
} from '@/modules/fixed-expenses/domain/schedule'
import type { UpdateFixedExpenseInstallmentInput } from '@/modules/fixed-expenses/http/dto/fixed-expenses.dto'

export class UpdateFixedExpenseInstallmentUseCase {
  constructor(
    private readonly repo: IFixedExpensesRepository,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async execute(
    id: string,
    number: number,
    userId: string,
    data: UpdateFixedExpenseInstallmentInput,
  ): Promise<void> {
    const expense = await this.repo.findByIdAndUser(id, userId)
    if (!expense) throw new FixedExpenseNotFoundError()

    const installment = expense.installments.find(i => i.number === number)
    if (!installment) throw new FixedExpenseInstallmentNotFoundError()

    // Only variable bills (power, water) move their due date; the others keep the schedule
    if (data.dueDate !== undefined && !expense.variableAmount) {
      throw new FixedExpenseDueDateChangeNotAllowedError()
    }

    const patch: InstallmentPatch = {}
    if (data.dueDate !== undefined) patch.dueDate = data.dueDate
    let propagation: EstimatePropagation | InstallmentAmountUpdate[] | null = null

    if (data.amount !== undefined) {
      const amount = data.amount
      patch.amount = amount
      patch.isEstimated = false
      // Variable: never copies the bill, only re-averages the later estimates; fixed recurring: a
      // price change applies from this month on; installment: refreshes estimates
      if (expense.variableAmount) {
        const confirmed = expense.installments.map(i =>
          i.number === number ? { ...i, amount, isEstimated: false } : i,
        )
        const updates = reestimateVariable(confirmed)
        propagation = updates.length > 0 ? updates : null
      } else {
        propagation =
          expense.kind === 'recurring'
            ? propagateRecurring(expense.installments, number, amount)
            : propagateEstimate(expense.installments, number, amount)
      }
    }

    if (data.paid !== undefined) {
      // Keep the original payment timestamp when re-marking an already paid installment
      patch.paidAt = data.paid ? (installment.paidAt ?? this.now()) : null
    }

    await this.repo.updateInstallment(id, number, patch, propagation)
  }
}
