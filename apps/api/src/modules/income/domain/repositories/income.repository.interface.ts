import type {
  CardBill,
  FixedBill,
  InvoiceGrossTotal,
  InvoicePayment,
} from '@/modules/income/domain/cashflow'
import type { ExtraIncomeEntry, MonthRef } from '@/modules/income/domain/projection'
import type {
  CreateDeductionInput,
  UpdateDeductionInput,
  UpdateExtraIncomeInput,
  UpsertSalaryInput,
} from '@/modules/income/http/dto/income.dto'

export type MemberRef = { id: string; name: string }
export type SalaryRecord = UpsertSalaryInput & { id: string }
export type DeductionRecord = { id: string; name: string; amount: number }
/** Entries ready to persist: payment month always resolved (vacations derive it from the period). */
export type NewExtraIncomes = {
  kind: ExtraIncomeEntry['kind']
  description?: string | null
  entries: {
    month: number
    year: number
    amount: number
    receivedDay: number | null
    startDate: string | null
    endDate: string | null
  }[]
}

export type IncomeSettingsRecord = {
  memberId: string | null
  calculateTaxes: boolean
  dependents: number
  salaryPayDay: number | null
  balanceDate: string | null
  emergencyReserve: number | null
  saveSurplus: boolean
  cdiAnnualRate: number | null
  cdiPercentage: number | null
}

/** Write methods scoped by owner return false when nothing matched (not found / not owned). */
export interface IIncomeRepository {
  findOwnedActiveMember(memberId: string, userId: string): Promise<MemberRef | null>
  findTitularMember(userId: string): Promise<MemberRef | null>
  findSettings(userId: string): Promise<IncomeSettingsRecord | null>
  upsertSettings(userId: string, patch: Partial<IncomeSettingsRecord>): Promise<void>

  listSalaries(userId: string): Promise<SalaryRecord[]>
  upsertSalary(userId: string, data: UpsertSalaryInput): Promise<{ id: string }>
  deleteSalary(id: string, userId: string): Promise<boolean>

  listDeductions(userId: string): Promise<DeductionRecord[]>
  createDeduction(userId: string, data: CreateDeductionInput): Promise<{ id: string }>
  updateDeduction(id: string, userId: string, data: UpdateDeductionInput): Promise<boolean>
  deleteDeduction(id: string, userId: string): Promise<boolean>

  listExtras(userId: string): Promise<ExtraIncomeEntry[]>
  /** Inserts every entry in one statement (all or nothing). */
  createExtras(userId: string, data: NewExtraIncomes): Promise<{ ids: string[] }>
  updateExtra(id: string, userId: string, data: UpdateExtraIncomeInput): Promise<boolean>
  deleteExtra(id: string, userId: string): Promise<boolean>

  /** Member's card installments summed per card and invoice month (same rules as the member tab). */
  sumCardInstallmentsByMonth(
    memberId: string,
    userId: string,
    from: MonthRef,
    to: MonthRef,
  ): Promise<CardBill[]>
  /**
   * Partial payments of the user's card invoices with competence up to `to` — earlier
   * ones too, since their excess may roll over as credit into the projection window.
   */
  listInvoicePayments(userId: string, to: MonthRef): Promise<InvoicePayment[]>
  /** Gross total of each card invoice of the user with competence between `from` and `to`. */
  listInvoiceGrossTotals(userId: string, from: MonthRef, to: MonthRef): Promise<InvoiceGrossTotal[]>
  listFixedExpenseInstallments(
    memberId: string,
    userId: string,
    fromDate: string,
    toDate: string,
  ): Promise<FixedBill[]>
}
