import type { FixedExpenseWithInstallments } from '@/modules/fixed-expenses/domain/repositories/fixed-expenses.repository.interface'
import {
  RECURRING_SUMMARY_BILLS,
  type ScheduleInstallment,
  summarize,
} from '@/modules/fixed-expenses/domain/schedule'
import type {
  FixedExpenseSummary,
  InstallmentView,
} from '@/modules/fixed-expenses/http/dto/fixed-expenses.dto'

export function toInstallmentView(installment: ScheduleInstallment): InstallmentView {
  return {
    number: installment.number,
    dueDate: installment.dueDate,
    amount: installment.amount,
    isEstimated: installment.isEstimated,
    paidAt: installment.paidAt ? installment.paidAt.toISOString() : null,
  }
}

export function toSummary(expense: FixedExpenseWithInstallments): FixedExpenseSummary {
  const summary = summarize(
    expense.installments,
    expense.kind === 'recurring' ? { pendingLimit: RECURRING_SUMMARY_BILLS } : {},
  )

  return {
    id: expense.id,
    name: expense.name,
    kind: expense.kind,
    variableAmount: expense.variableAmount,
    endedOn: expense.endedOn,
    memberId: expense.memberId,
    memberName: expense.memberName,
    dueDay: expense.dueDay,
    firstDueDate: expense.firstDueDate,
    installmentsCount: expense.installmentsCount,
    createdAt: expense.createdAt.toISOString(),
    paidCount: summary.paidCount,
    paidAmount: summary.paidAmount,
    remainingAmount: summary.remainingAmount,
    hasEstimatedRemaining: summary.hasEstimatedRemaining,
    nextInstallment: summary.nextInstallment,
  }
}
