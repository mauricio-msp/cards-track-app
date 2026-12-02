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
    savingsBalance: z.number(), // account balance on balanceDate
    balanceDate: z.string().nullable(),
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

export const FlowSchema = z.object({
  openingBalance: z.number(),
  receipts: z.array(CashEventSchema),
  receiptsTotal: z.number(),
  result: z.number(),
  closingBalance: z.number(),
  lowestBalance: z.number(),
  lowestBalanceDate: z.string().nullable(),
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
  months: z.array(ProjectionMonthSchema),
})

export type CashEvent = z.infer<typeof CashEventSchema>
export type Flow = z.infer<typeof FlowSchema>
export type VacationEstimate = z.infer<typeof VacationEstimateSchema>
export type Payslip = z.infer<typeof PayslipSchema>
export type Salary = z.infer<typeof SalarySchema>
export type Deduction = z.infer<typeof DeductionSchema>
export type ExtraIncome = z.infer<typeof ExtraIncomeSchema>
export type Income = z.infer<typeof IncomeSchema>
export type ProjectionMonth = z.infer<typeof ProjectionMonthSchema>
