import type { FixedExpenseKind } from '@/db/schema'
import type {
  EstimatePropagation,
  ScheduleEntry,
  ScheduleInstallment,
} from '@/modules/fixed-expenses/domain/schedule'

export type FixedExpenseRecord = {
  id: string
  name: string
  kind: FixedExpenseKind
  endedOn: string | null
  memberId: string
  memberName: string
  dueDay: number
  firstDueDate: string
  installmentsCount: number | null
  createdAt: Date
}

export type FixedExpenseWithInstallments = FixedExpenseRecord & {
  installments: ScheduleInstallment[]
}

export type MemberMonthInstallment = {
  fixedExpenseId: string
  name: string
  kind: FixedExpenseKind
  installmentsCount: number | null
  installment: ScheduleInstallment
}

export type InstallmentPatch = {
  amount?: number
  isEstimated?: boolean
  paidAt?: Date | null
}

export interface IFixedExpensesRepository {
  findOwnedActiveMember(memberId: string, userId: string): Promise<{ id: string } | null>
  create(
    data: {
      userId: string
      memberId: string
      name: string
      kind: FixedExpenseKind
      dueDay: number
      firstDueDate: string
      installmentsCount: number | null
    },
    schedule: (ScheduleEntry & { paidAt?: Date | null })[],
  ): Promise<{ id: string }>
  findAllByUser(userId: string): Promise<FixedExpenseWithInstallments[]>
  findByIdAndUser(id: string, userId: string): Promise<FixedExpenseWithInstallments | null>
  update(id: string, userId: string, data: { name?: string; memberId?: string }): Promise<void>
  delete(id: string, userId: string): Promise<void>
  /** Applies the patch to one installment and the estimate propagation atomically. */
  updateInstallment(
    fixedExpenseId: string,
    number: number,
    patch: InstallmentPatch,
    propagation: EstimatePropagation | null,
  ): Promise<void>
  markOverdueAsPaid(fixedExpenseId: string, untilDate: string, paidAt: Date): Promise<number>
  findMemberInstallmentsInRange(
    memberId: string,
    userId: string,
    fromDate: string,
    toDate: string,
  ): Promise<MemberMonthInstallment[]>
  /** Generates the missing months of the user active recurring expenses up to untilDate. */
  extendRecurring(userId: string, untilDate: string): Promise<void>
  /** Stops a recurring expense: keeps installments due until lastDueDate, drops later unpaid ones. */
  endRecurring(id: string, lastDueDate: string): Promise<void>
}
