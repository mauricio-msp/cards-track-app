import { taxSettingsOf } from '@/modules/income/application/resolve-projection-member'
import { salaryVersionFor } from '@/modules/income/domain/projection'
import type { IIncomeRepository } from '@/modules/income/domain/repositories/income.repository.interface'
import {
  computeVacationPay,
  vacationDays,
  vacationPaymentMonth,
} from '@/modules/income/domain/vacation'
import type {
  VacationEstimateQuery,
  VacationEstimateView,
} from '@/modules/income/http/dto/income.dto'

/** Suggested vacation receipt for a period, from the salary in force when the vacation starts. */
export class GetVacationEstimateUseCase {
  constructor(private readonly repo: IIncomeRepository) {}

  async execute(userId: string, query: VacationEstimateQuery): Promise<VacationEstimateView> {
    const [settings, salaries] = await Promise.all([
      this.repo.findSettings(userId),
      this.repo.listSalaries(userId),
    ])
    const [year, month] = query.startDate.split('-').map(Number)
    const salary = salaryVersionFor(month - 1, year, salaries)
    const days = vacationDays(query.startDate, query.endDate)
    const payment = vacationPaymentMonth(query.startDate)
    const pay = computeVacationPay(salary?.grossAmount ?? 0, days, year, taxSettingsOf(settings))

    return {
      days,
      paymentMonth: payment.month,
      paymentYear: payment.year,
      gross: pay.gross,
      inss: pay.inss,
      irrf: pay.irrf,
      net: pay.net,
    }
  }
}
