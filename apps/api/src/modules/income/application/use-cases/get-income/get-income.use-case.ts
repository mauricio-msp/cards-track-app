import {
  resolveProjectionMember,
  taxSettingsOf,
} from '@/modules/income/application/resolve-projection-member'
import { computePayslip, estimateExtraIncomes } from '@/modules/income/domain/payroll-taxes'
import type { IIncomeRepository } from '@/modules/income/domain/repositories/income.repository.interface'
import type { IncomeView } from '@/modules/income/http/dto/income.dto'

export class GetIncomeUseCase {
  constructor(private readonly repo: IIncomeRepository) {}

  async execute(userId: string): Promise<IncomeView> {
    const [settings, salaries, deductions, extras] = await Promise.all([
      this.repo.findSettings(userId),
      this.repo.listSalaries(userId),
      this.repo.listDeductions(userId),
      this.repo.listExtras(userId),
    ])
    const member = await resolveProjectionMember(this.repo, userId, settings)
    const taxes = taxSettingsOf(settings)
    const deductionsTotal = deductions.reduce((total, d) => total + d.amount, 0)

    return {
      settings: {
        memberId: member?.id ?? null,
        memberName: member?.name ?? null,
        ...taxes,
        salaryPayDay: settings?.salaryPayDay ?? null,
        balanceDate: settings?.balanceDate ?? null,
        emergencyReserve: settings?.emergencyReserve ?? null,
        saveSurplus: settings?.saveSurplus ?? true,
        cdiAnnualRate: settings?.cdiAnnualRate ?? null,
        cdiPercentage: settings?.cdiPercentage ?? null,
      },
      // Each version is taxed with the table of the year it starts in
      salaries: salaries.map(salary => ({
        ...salary,
        payslip: computePayslip(salary.grossAmount, deductionsTotal, salary.effectiveYear, taxes),
        estimates: estimateExtraIncomes(salary.grossAmount, salary.effectiveYear, taxes),
      })),
      deductions,
      extras,
    }
  }
}
