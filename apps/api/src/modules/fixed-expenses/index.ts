import { db } from '@/db'
import { CreateFixedExpenseUseCase } from '@/modules/fixed-expenses/application/use-cases/create-fixed-expense/create-fixed-expense.use-case'
import { DeleteFixedExpenseUseCase } from '@/modules/fixed-expenses/application/use-cases/delete-fixed-expense/delete-fixed-expense.use-case'
import { EndRecurringFixedExpenseUseCase } from '@/modules/fixed-expenses/application/use-cases/end-recurring-fixed-expense/end-recurring-fixed-expense.use-case'
import { GetFixedExpenseUseCase } from '@/modules/fixed-expenses/application/use-cases/get-fixed-expense/get-fixed-expense.use-case'
import { GetFixedExpensesUseCase } from '@/modules/fixed-expenses/application/use-cases/get-fixed-expenses/get-fixed-expenses.use-case'
import { GetMemberFixedExpensesUseCase } from '@/modules/fixed-expenses/application/use-cases/get-member-fixed-expenses/get-member-fixed-expenses.use-case'
import { GetPendingEstimatesUseCase } from '@/modules/fixed-expenses/application/use-cases/get-pending-estimates/get-pending-estimates.use-case'
import { PayOverdueInstallmentsUseCase } from '@/modules/fixed-expenses/application/use-cases/pay-overdue-installments/pay-overdue-installments.use-case'
import { UpdateFixedExpenseInstallmentUseCase } from '@/modules/fixed-expenses/application/use-cases/update-fixed-expense-installment/update-fixed-expense-installment.use-case'
import { UpdateFixedExpenseUseCase } from '@/modules/fixed-expenses/application/use-cases/update-fixed-expense/update-fixed-expense.use-case'
import { CreateFixedExpenseController } from '@/modules/fixed-expenses/http/controllers/create-fixed-expense.controller'
import { DeleteFixedExpenseController } from '@/modules/fixed-expenses/http/controllers/delete-fixed-expense.controller'
import { EndRecurringFixedExpenseController } from '@/modules/fixed-expenses/http/controllers/end-recurring-fixed-expense.controller'
import { GetFixedExpenseController } from '@/modules/fixed-expenses/http/controllers/get-fixed-expense.controller'
import { GetFixedExpensesController } from '@/modules/fixed-expenses/http/controllers/get-fixed-expenses.controller'
import { GetMemberFixedExpensesController } from '@/modules/fixed-expenses/http/controllers/get-member-fixed-expenses.controller'
import { GetPendingEstimatesController } from '@/modules/fixed-expenses/http/controllers/get-pending-estimates.controller'
import { PayOverdueInstallmentsController } from '@/modules/fixed-expenses/http/controllers/pay-overdue-installments.controller'
import { UpdateFixedExpenseInstallmentController } from '@/modules/fixed-expenses/http/controllers/update-fixed-expense-installment.controller'
import { UpdateFixedExpenseController } from '@/modules/fixed-expenses/http/controllers/update-fixed-expense.controller'
import { fixedExpensesRoutes } from '@/modules/fixed-expenses/http/routes'
import { FixedExpensesRepository } from '@/modules/fixed-expenses/infra/fixed-expenses.repository'

const repository = new FixedExpensesRepository(db)

const controllers = {
  createFixedExpense: new CreateFixedExpenseController(new CreateFixedExpenseUseCase(repository)),
  getFixedExpenses: new GetFixedExpensesController(new GetFixedExpensesUseCase(repository)),
  getFixedExpense: new GetFixedExpenseController(new GetFixedExpenseUseCase(repository)),
  updateFixedExpense: new UpdateFixedExpenseController(new UpdateFixedExpenseUseCase(repository)),
  deleteFixedExpense: new DeleteFixedExpenseController(new DeleteFixedExpenseUseCase(repository)),
  updateFixedExpenseInstallment: new UpdateFixedExpenseInstallmentController(
    new UpdateFixedExpenseInstallmentUseCase(repository),
  ),
  payOverdueInstallments: new PayOverdueInstallmentsController(
    new PayOverdueInstallmentsUseCase(repository),
  ),
  getMemberFixedExpenses: new GetMemberFixedExpensesController(
    new GetMemberFixedExpensesUseCase(repository),
  ),
  endRecurringFixedExpense: new EndRecurringFixedExpenseController(
    new EndRecurringFixedExpenseUseCase(repository),
  ),
  getPendingEstimates: new GetPendingEstimatesController(
    new GetPendingEstimatesUseCase(repository),
  ),
}

export const fixedExpensesModule = fixedExpensesRoutes(controllers)
