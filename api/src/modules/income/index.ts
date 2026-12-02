import { db } from '@/db'
import { FixedExpensesRepository } from '@/modules/fixed-expenses/infra/fixed-expenses.repository'
import { GetIncomeUseCase } from '@/modules/income/application/use-cases/get-income/get-income.use-case'
import { GetProjectionUseCase } from '@/modules/income/application/use-cases/get-projection/get-projection.use-case'
import { GetVacationEstimateUseCase } from '@/modules/income/application/use-cases/get-vacation-estimate/get-vacation-estimate.use-case'
import { ManageIncomeRecordsUseCase } from '@/modules/income/application/use-cases/manage-income-records/manage-income-records.use-case'
import { UpdateIncomeSettingsUseCase } from '@/modules/income/application/use-cases/update-income-settings/update-income-settings.use-case'
import { IncomeController } from '@/modules/income/http/controllers/income.controller'
import { incomeRoutes } from '@/modules/income/http/routes'
import { IncomeRepository } from '@/modules/income/infra/income.repository'

const repository = new IncomeRepository(db)
// Recurring fixed expenses are generated on demand; the projection asks for its whole window
const fixedExpenses = new FixedExpensesRepository(db)

const controller = new IncomeController({
  getIncome: new GetIncomeUseCase(repository),
  updateSettings: new UpdateIncomeSettingsUseCase(repository),
  records: new ManageIncomeRecordsUseCase(repository),
  getProjection: new GetProjectionUseCase(repository, undefined, (userId, until) =>
    fixedExpenses.extendRecurring(userId, until),
  ),
  getVacationEstimate: new GetVacationEstimateUseCase(repository),
})

export const incomeModule = incomeRoutes(controller)
