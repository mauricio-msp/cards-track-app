import {
  FixedExpenseInstallmentNotFoundError,
  FixedExpenseNotFoundError,
} from '@/modules/fixed-expenses/domain/errors/fixed-expenses.errors'
import type {
  IFixedExpensesRepository,
  InstallmentPatch,
} from '@/modules/fixed-expenses/domain/repositories/fixed-expenses.repository.interface'
import {
  type EstimatePropagation,
  propagateEstimate,
  propagateRecurring,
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

    const patch: InstallmentPatch = {}
    let propagation: EstimatePropagation | null = null

    if (data.amount !== undefined) {
      patch.amount = data.amount
      patch.isEstimated = false
      // Recurring: a price change applies from this month on; installment: refreshes estimates
      propagation =
        expense.kind === 'recurring'
          ? propagateRecurring(expense.installments, number, data.amount)
          : propagateEstimate(expense.installments, number, data.amount)
    }

    if (data.paid !== undefined) {
      // Keep the original payment timestamp when re-marking an already paid installment
      patch.paidAt = data.paid ? (installment.paidAt ?? this.now()) : null
    }

    await this.repo.updateInstallment(id, number, patch, propagation)
  }
}
