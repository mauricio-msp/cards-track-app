import { toInstallmentView } from '@/modules/fixed-expenses/application/mappers'
import { monthRange, recurringHorizon } from '@/modules/fixed-expenses/domain/period'
import type { IFixedExpensesRepository } from '@/modules/fixed-expenses/domain/repositories/fixed-expenses.repository.interface'
import type {
  MemberFixedExpenseItem,
  MemberFixedExpensesQuery,
} from '@/modules/fixed-expenses/http/dto/fixed-expenses.dto'

export class GetMemberFixedExpensesUseCase {
  constructor(
    private readonly repo: IFixedExpensesRepository,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async execute(
    memberId: string,
    userId: string,
    query: MemberFixedExpensesQuery,
  ): Promise<MemberFixedExpenseItem[]> {
    const now = this.now()
    const month = query.month ?? now.getMonth()
    const year = query.year ?? now.getFullYear()
    const { from, to } = monthRange(year, month)
    const horizon = recurringHorizon(now)
    await this.repo.extendRecurring(userId, to > horizon ? to : horizon)

    const rows = await this.repo.findMemberInstallmentsInRange(memberId, userId, from, to)

    return rows.map(row => ({
      fixedExpenseId: row.fixedExpenseId,
      name: row.name,
      kind: row.kind,
      variableAmount: row.variableAmount,
      installmentsCount: row.installmentsCount,
      installment: toInstallmentView(row.installment),
    }))
  }
}
