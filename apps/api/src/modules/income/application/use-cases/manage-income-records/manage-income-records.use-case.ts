import { IncomeRecordNotFoundError } from '@/modules/income/domain/errors/income.errors'
import type { IIncomeRepository } from '@/modules/income/domain/repositories/income.repository.interface'
import { vacationPaymentMonth } from '@/modules/income/domain/vacation'
import type {
  CreateDeductionInput,
  CreateExtraIncomeInput,
  UpdateDeductionInput,
  UpdateExtraIncomeInput,
  UpsertSalaryInput,
} from '@/modules/income/http/dto/income.dto'

/** Vacation entries are paid 2 days before the start: that defines their month (DTO validated). */
function resolveExtraEntry(entry: CreateExtraIncomeInput['entries'][number]) {
  const period =
    entry.startDate && entry.endDate ? { startDate: entry.startDate, endDate: entry.endDate } : null
  const payment = period
    ? vacationPaymentMonth(period.startDate)
    : { month: entry.month as number, year: entry.year as number }
  return {
    ...payment,
    amount: entry.amount,
    receivedDay: period ? null : (entry.receivedDay ?? null),
    startDate: period?.startDate ?? null,
    endDate: period?.endDate ?? null,
  }
}

/**
 * Owner-scoped CRUD for salary versions, fixed deductions and extra incomes. The repository
 * filters every write by userId, so "nothing matched" means not found or not owned.
 */
export class ManageIncomeRecordsUseCase {
  constructor(private readonly repo: IIncomeRepository) {}

  upsertSalary(userId: string, data: UpsertSalaryInput) {
    return this.repo.upsertSalary(userId, data)
  }

  async deleteSalary(id: string, userId: string): Promise<void> {
    if (!(await this.repo.deleteSalary(id, userId))) throw new IncomeRecordNotFoundError('Salário')
  }

  createDeduction(userId: string, data: CreateDeductionInput) {
    return this.repo.createDeduction(userId, data)
  }

  async updateDeduction(id: string, userId: string, data: UpdateDeductionInput): Promise<void> {
    if (!(await this.repo.updateDeduction(id, userId, data))) {
      throw new IncomeRecordNotFoundError('Desconto')
    }
  }

  async deleteDeduction(id: string, userId: string): Promise<void> {
    if (!(await this.repo.deleteDeduction(id, userId))) {
      throw new IncomeRecordNotFoundError('Desconto')
    }
  }

  createExtras(userId: string, data: CreateExtraIncomeInput) {
    return this.repo.createExtras(userId, {
      kind: data.kind,
      description: data.description,
      entries: data.entries.map(resolveExtraEntry),
    })
  }

  async updateExtra(id: string, userId: string, data: UpdateExtraIncomeInput): Promise<void> {
    // A new vacation period moves the payment month along with it
    const payment = data.startDate ? vacationPaymentMonth(data.startDate) : null
    const patch = payment ? { ...data, ...payment } : data
    if (!(await this.repo.updateExtra(id, userId, patch))) {
      throw new IncomeRecordNotFoundError('Renda extra')
    }
  }

  async deleteExtra(id: string, userId: string): Promise<void> {
    if (!(await this.repo.deleteExtra(id, userId))) {
      throw new IncomeRecordNotFoundError('Renda extra')
    }
  }
}
