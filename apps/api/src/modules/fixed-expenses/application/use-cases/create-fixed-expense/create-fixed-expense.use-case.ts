import { FixedExpenseMemberNotFoundError } from '@/modules/fixed-expenses/domain/errors/fixed-expenses.errors'
import { recurringHorizon } from '@/modules/fixed-expenses/domain/period'
import type { IFixedExpensesRepository } from '@/modules/fixed-expenses/domain/repositories/fixed-expenses.repository.interface'
import { buildSchedule, countDueUntil } from '@/modules/fixed-expenses/domain/schedule'
import type { CreateFixedExpenseInput } from '@/modules/fixed-expenses/http/dto/fixed-expenses.dto'

export class CreateFixedExpenseUseCase {
  constructor(
    private readonly repo: IFixedExpensesRepository,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async execute(userId: string, data: CreateFixedExpenseInput): Promise<{ id: string }> {
    const member = await this.repo.findOwnedActiveMember(data.memberId, userId)
    if (!member) throw new FixedExpenseMemberNotFoundError()

    const isRecurring = data.kind === 'recurring'
    const isVariable = isRecurring && data.variableAmount
    // Recurring: generate from the first due date up to the horizon (at least one month); the
    // rest is generated on demand. Fixed amounts are known prices, never estimates; variable ones
    // (power, water) are all estimated by the informed approximate value until each bill arrives.
    const count = isRecurring
      ? Math.max(1, countDueUntil(data.firstDueDate, data.dueDay, recurringHorizon(this.now())))
      : (data.installmentsCount as number) // DTO guarantees it for installment expenses
    const built = buildSchedule({ ...data, installmentsCount: count })
    const paidUntil = isRecurring ? 0 : (data.paidInstallments ?? 0)
    const paidAt = this.now()
    const schedule = built.map(entry => ({
      ...entry,
      isEstimated: isVariable ? true : isRecurring ? false : entry.isEstimated,
      paidAt: entry.number <= paidUntil ? paidAt : null,
    }))

    return this.repo.create(
      {
        userId,
        memberId: data.memberId,
        name: data.name,
        kind: data.kind,
        variableAmount: isVariable,
        dueDay: data.dueDay,
        // Normalized to the real first due date (due day applied to the first month)
        firstDueDate: schedule[0].dueDate,
        installmentsCount: isRecurring ? null : count,
      },
      schedule,
    )
  }
}
