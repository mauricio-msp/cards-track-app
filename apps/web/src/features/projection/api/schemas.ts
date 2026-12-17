import { z } from 'zod'

export const EXTRA_INCOME_KINDS = ['vacation', 'thirteenth', 'fgts_birthday', 'other'] as const
export const ExtraIncomeKindSchema = z.enum(EXTRA_INCOME_KINDS)
export type ExtraIncomeKind = z.infer<typeof ExtraIncomeKindSchema>

export const EXTRA_INCOME_LABELS: Record<ExtraIncomeKind, string> = {
  vacation: 'Férias',
  thirteenth: '13º salário',
  fgts_birthday: 'Saque-aniversário FGTS',
  other: 'Outro',
}

export const PayslipSchema = z.object({
  gross: z.number(),
  inss: z.number(),
  irrf: z.number(),
  deductions: z.number(),
  net: z.number(),
})

export const SalarySchema = z.object({
  id: z.string(),
  grossAmount: z.number(),
  effectiveMonth: z.number(),
  effectiveYear: z.number(),
  payslip: PayslipSchema,
  estimates: z.object({
    thirteenthFirst: z.number(),
    thirteenthSecond: z.number(),
    vacationThird: z.number(),
  }),
})

export const DeductionSchema = z.object({ id: z.string(), name: z.string(), amount: z.number() })

export const ExtraIncomeSchema = z.object({
  id: z.string(),
  kind: ExtraIncomeKindSchema,
  description: z.string().nullable(),
  month: z.number(), // payment month (0-based)
  year: z.number(),
  amount: z.number(),
  startDate: z.string().nullable(), // vacation period
  endDate: z.string().nullable(),
  /** Day of the month it is received; null = default by kind */
  receivedDay: z.number().nullable(),
})

export const VacationEstimateSchema = z.object({
  days: z.number(),
  paymentMonth: z.number(),
  paymentYear: z.number(),
  gross: z.number(),
  inss: z.number(),
  irrf: z.number(),
  net: z.number(),
})

export const IncomeSchema = z.object({
  settings: z.object({
    memberId: z.string().nullable(),
    memberName: z.string().nullable(),
    calculateTaxes: z.boolean(),
    dependents: z.number(),
    salaryPayDay: z.number().nullable(), // null = last business day
    balanceDate: z.string().nullable(),
    /** Emergency reserve on balanceDate; null = not tracked */
    emergencyReserve: z.number().nullable(),
    /** On salary day, what is left in the account goes to the reserve */
    saveSurplus: z.boolean(),
    /** Annual CDI in hundredths of a percent (1490 = 14,90%); null = no yield */
    cdiAnnualRate: z.number().nullable(),
    /** Share of the CDI the reserve earns, hundredths of a percent (10000 = 100%) */
    cdiPercentage: z.number().nullable(),
  }),
  salaries: z.array(SalarySchema),
  deductions: z.array(DeductionSchema),
  extras: z.array(ExtraIncomeSchema),
})

export const CashEventSchema = z.object({
  id: z.string(),
  date: z.string(), // YYYY-MM-DD
  type: z.enum(['salary', 'extra', 'card', 'fixed']),
  label: z.string(),
  amount: z.number(),
  isEstimated: z.boolean().optional(),
  extraKind: ExtraIncomeKindSchema.optional(),
})

const SalaryBreakdownSchema = PayslipSchema.extend({
  workedDays: z.number(),
  payDate: z.string(),
})

export const ReserveWithdrawalSchema = z.object({
  eventId: z.string(),
  date: z.string(),
  amount: z.number(),
})

export const FlowSchema = z.object({
  openingBalance: z.number(),
  receipts: z.array(CashEventSchema),
  receiptsTotal: z.number(),
  result: z.number(),
  closingBalance: z.number(),
  lowestBalance: z.number(),
  lowestBalanceDate: z.string().nullable(),
  /** Emergency reserve at the start/end of the month; null = not tracked (no limit) */
  reserveOpening: z.number().nullable(),
  reserveClosing: z.number().nullable(),
  /** Total taken from the reserve this month */
  reserveUsed: z.number(),
  /** One withdrawal per bill that would have left the account below zero */
  reserveWithdrawals: z.array(ReserveWithdrawalSchema),
  reserveDepletedOn: z.string().nullable(),
  /** What was left in the account and went to the reserve on salary day; null = nothing sent */
  reserveDeposit: z.object({ date: z.string(), amount: z.number() }).nullable(),
  /**
   * Part of the surplus kept in the account on salary day because the cycle up to the next salary
   * is short of it; `shortfallDate` = day of that deepest shortfall. null = nothing kept
   */
  reserveRetained: z
    .object({ date: z.string(), amount: z.number(), shortfallDate: z.string().nullable() })
    .nullable(),
  /** Yield credited to the reserve on the last day of the month */
  reserveYield: z.number(),
})

export const ProjectionMonthSchema = z.object({
  month: z.number(),
  year: z.number(),
  bills: z.array(CashEventSchema),
  billsTotal: z.number(),
  hasEstimated: z.boolean(),
  salary: SalaryBreakdownSchema,
  salaryWithoutExtras: SalaryBreakdownSchema,
  withExtras: FlowSchema,
  withoutExtras: FlowSchema,
})

export const ProjectionSchema = z.object({
  memberId: z.string().nullable(),
  /** Events on or before this date are already in the opening balance */
  balanceDate: z.string(),
  /** Reserve on balanceDate; null = not tracked or period before it */
  emergencyReserve: z.number().nullable(),
  reserveRule: z.object({
    /** false = period before the reserve month: no deposit or yield simulated */
    simulated: z.boolean(),
    saveSurplus: z.boolean(),
    cdiAnnualRate: z.number().nullable(),
    cdiPercentage: z.number().nullable(),
  }),
  months: z.array(ProjectionMonthSchema),
})

export type CashEvent = z.infer<typeof CashEventSchema>
export type Flow = z.infer<typeof FlowSchema>
export type ReserveWithdrawal = z.infer<typeof ReserveWithdrawalSchema>
export type ReserveDeposit = NonNullable<Flow['reserveDeposit']>
export type ReserveRetained = NonNullable<Flow['reserveRetained']>
export type ReserveRule = z.infer<typeof ProjectionSchema>['reserveRule']
export type VacationEstimate = z.infer<typeof VacationEstimateSchema>
export type Payslip = z.infer<typeof PayslipSchema>
export type Salary = z.infer<typeof SalarySchema>
export type Deduction = z.infer<typeof DeductionSchema>
export type ExtraIncome = z.infer<typeof ExtraIncomeSchema>
export type Income = z.infer<typeof IncomeSchema>
export type ProjectionMonth = z.infer<typeof ProjectionMonthSchema>
