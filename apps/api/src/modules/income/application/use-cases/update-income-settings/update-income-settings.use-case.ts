import { IncomeMemberNotFoundError } from '@/modules/income/domain/errors/income.errors'
import { toLocalIsoDate } from '@/modules/income/domain/period'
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

    // The account balance is "as of today": the cash flow only counts events after this date
    const balanceDate = data.savingsBalance !== undefined ? toLocalIsoDate(this.now()) : undefined
    await this.repo.upsertSettings(userId, {
      ...data,
      ...(balanceDate ? { balanceDate } : {}),
    })
  }
}
