import { IncomeMemberNotFoundError } from '@/modules/income/domain/errors/income.errors'
import type { IIncomeRepository } from '@/modules/income/domain/repositories/income.repository.interface'
import type { UpdateIncomeSettingsInput } from '@/modules/income/http/dto/income.dto'

export class UpdateIncomeSettingsUseCase {
  constructor(
    private readonly repo: IIncomeRepository,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async execute(userId: string, data: UpdateIncomeSettingsInput): Promise<void> {
    if (data.memberId) {
      const member = await this.repo.findOwnedActiveMember(data.memberId, userId)
      if (!member) throw new IncomeMemberNotFoundError()
    }

    // The reserve is the one at the start of the current month (day 1, before any bill): the
    // projection starts there and shows every receipt and bill of the month, paid or not
    const now = this.now()
    const balanceDate =
      data.emergencyReserve !== undefined
        ? `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`
        : undefined
    await this.repo.upsertSettings(userId, { ...data, ...(balanceDate ? { balanceDate } : {}) })
  }
}
