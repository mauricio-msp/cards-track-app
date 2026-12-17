import { z } from 'zod'

import { extraIncomeKind } from '@/db/schema'

const amountInCents = z
  .number({ error: 'Valor deve ser um número' })
  .int('Valor deve ser em centavos (inteiro)')
  .positive('Valor deve ser maior que zero')

const month = z
  .number({ error: 'Mês inválido' })
  .int('Mês inválido')
  .min(0, 'Mês inválido')
  .max(11, 'Mês inválido')

const year = z
  .number({ error: 'Ano inválido' })
  .int('Ano inválido')
  .min(2000, 'Ano inválido')
  .max(2100, 'Ano inválido')

const name = z.string().trim().min(1, 'Nome é obrigatório').max(120, 'Nome muito longo')

export const updateIncomeSettingsDto = z
  .object({
    memberId: z.string().uuid('Membro inválido').optional(),
    calculateTaxes: z.boolean().optional(),
    dependents: z
      .number({ error: 'Dependentes inválido' })
      .int('Dependentes inválido')
      .min(0, 'Dependentes inválido')
      .max(20, 'Dependentes inválido')
      .optional(),
    /** null = last business day of the month */
    salaryPayDay: z
      .number({ error: 'Dia do pagamento inválido' })
      .int('Dia do pagamento inválido')
      .min(1, 'Dia do pagamento inválido')
      .max(31, 'Dia do pagamento inválido')
      .nullable()
      .optional(),
    /** Emergency reserve at the start of the current month (cents); null stops tracking it */
    emergencyReserve: z
      .number({ error: 'Saldo da reserva inválido' })
      .int('Saldo da reserva deve ser em centavos (inteiro)')
      .min(0, 'Saldo da reserva não pode ser negativo')
      .nullable()
      .optional(),
    /** Send what is left in the account to the reserve on salary day */
    saveSurplus: z.boolean({ error: 'Opção de guardar a sobra inválida' }).optional(),
    /** Annual CDI rate in hundredths of a percent (1490 = 14.90%); null = no yield */
    cdiAnnualRate: z
      .number({ error: 'Taxa do CDI inválida' })
      .int('Taxa do CDI inválida')
      .min(1, 'Taxa do CDI inválida')
      .max(10000, 'Taxa do CDI inválida')
      .nullable()
      .optional(),
    /** Share of the CDI the reserve earns, hundredths of a percent (10000 = 100%) */
    cdiPercentage: z
      .number({ error: 'Percentual do CDI inválido' })
      .int('Percentual do CDI inválido')
      .min(1, 'Percentual do CDI inválido')
      .max(100000, 'Percentual do CDI inválido')
      .nullable()
      .optional(),
  })
  .refine(d => Object.values(d).some(v => v !== undefined), {
    message: 'Informe ao menos um campo para atualizar',
  })

export const upsertSalaryDto = z.object({
  grossAmount: amountInCents,
  effectiveMonth: month,
  effectiveYear: year,
})

export const createDeductionDto = z.object({ name, amount: amountInCents })
export const updateDeductionDto = z
  .object({ name: name.optional(), amount: amountInCents.optional() })
  .refine(d => d.name !== undefined || d.amount !== undefined, {
    message: 'Informe ao menos um campo para atualizar',
  })

export const extraIncomeKindSchema = z.enum(extraIncomeKind.enumValues, {
  error: 'Tipo de renda extra inválido',
})

const extraDescription = z.string().trim().max(120, 'Descrição muito longa').nullish()

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Data deve estar no formato AAAA-MM-DD')
  .refine(value => {
    const parsed = new Date(`${value}T00:00:00Z`)
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
  }, 'Data inválida')

const MAX_VACATION_DAYS = 30
const DAY_MS = 24 * 60 * 60 * 1000

/** Validates a vacation period: both dates, end on/after start, at most 30 days. */
function checkVacationPeriod(
  period: { startDate?: string | null; endDate?: string | null },
  ctx: z.RefinementCtx,
  path: (string | number)[],
) {
  if (!period.startDate || !period.endDate) {
    ctx.addIssue({ code: 'custom', path, message: 'Informe o início e o fim das férias' })
    return
  }
  const days =
    (Date.parse(`${period.endDate}T00:00:00Z`) - Date.parse(`${period.startDate}T00:00:00Z`)) /
      DAY_MS +
    1
  if (days < 1) {
    ctx.addIssue({ code: 'custom', path, message: 'O fim das férias deve ser após o início' })
  } else if (days > MAX_VACATION_DAYS) {
    ctx.addIssue({ code: 'custom', path, message: 'Férias de no máximo 30 dias por período' })
  }
}

const extraEntry = z.object({
  month: month.optional(),
  year: year.optional(),
  amount: amountInCents,
  /** Day of the month it arrives (default by kind); vacation uses its period instead */
  receivedDay: z
    .number({ error: 'Dia do recebimento inválido' })
    .int('Dia do recebimento inválido')
    .min(1, 'Dia do recebimento inválido')
    .max(31, 'Dia do recebimento inválido')
    .nullish(),
  startDate: isoDate.nullish(),
  endDate: isoDate.nullish(),
})

/**
 * One or more entries of the same kind, saved atomically (the 13º is two: Nov and Dec).
 * Vacation entries carry the period; their payment month is derived on the server.
 */
export const createExtraIncomeDto = z
  .object({
    kind: extraIncomeKindSchema,
    description: extraDescription,
    entries: z
      .array(extraEntry)
      .min(1, 'Informe ao menos um lançamento')
      .max(12, 'Máximo de 12 lançamentos por vez'),
  })
  .superRefine((data, ctx) => {
    data.entries.forEach((entry, index) => {
      if (data.kind === 'vacation') {
        checkVacationPeriod(entry, ctx, ['entries', index])
      } else if (entry.month === undefined || entry.year === undefined) {
        ctx.addIssue({ code: 'custom', path: ['entries', index], message: 'Informe mês e ano' })
      }
    })
  })

export const updateExtraIncomeDto = z
  .object({
    kind: extraIncomeKindSchema,
    description: extraDescription,
    month,
    year,
    amount: amountInCents,
    startDate: isoDate.nullish(),
    endDate: isoDate.nullish(),
    receivedDay: z
      .number({ error: 'Dia do recebimento inválido' })
      .int('Dia do recebimento inválido')
      .min(1, 'Dia do recebimento inválido')
      .max(31, 'Dia do recebimento inválido')
      .nullable(),
  })
  .partial()
  .refine(d => Object.values(d).some(v => v !== undefined), {
    message: 'Informe ao menos um campo para atualizar',
  })
  .superRefine((data, ctx) => {
    if (data.startDate !== undefined || data.endDate !== undefined) {
      checkVacationPeriod(data, ctx, ['startDate'])
    }
  })

export const vacationEstimateQueryDto = z
  .object({ startDate: isoDate, endDate: isoDate })
  .superRefine((data, ctx) => checkVacationPeriod(data, ctx, ['startDate']))

// Empty query values (?month=) mean "not informed", not 0 (January)
const optionalQueryNumber = <T extends z.ZodType>(schema: T) =>
  z.preprocess(v => (v === '' || v === undefined ? undefined : Number(v)), schema.optional())

export const projectionQueryDto = z.object({
  month: optionalQueryNumber(month),
  year: optionalQueryNumber(year),
})

export const idParams = z.object({ id: z.string().uuid('Identificador inválido') })

// Responses
export const salaryResponse = z.object({
  id: z.string(),
  grossAmount: z.number(),
  effectiveMonth: z.number(),
  effectiveYear: z.number(),
  /** Monthly payslip of this version with the current tax settings and deductions */
  payslip: z.object({
    gross: z.number(),
    inss: z.number(),
    irrf: z.number(),
    deductions: z.number(),
    net: z.number(),
  }),
  /** Suggested net amounts for extra incomes based on this version */
  estimates: z.object({
    thirteenthFirst: z.number(),
    thirteenthSecond: z.number(),
    vacationThird: z.number(),
  }),
})
export const deductionResponse = z.object({ id: z.string(), name: z.string(), amount: z.number() })
export const extraIncomeResponse = z.object({
  id: z.string(),
  kind: extraIncomeKindSchema,
  description: z.string().nullable(),
  month: z.number(),
  year: z.number(),
  amount: z.number(),
  startDate: z.string().nullable(),
  endDate: z.string().nullable(),
  receivedDay: z.number().nullable(),
})
export const vacationEstimateResponse = z.object({
  days: z.number(),
  paymentMonth: z.number(),
  paymentYear: z.number(),
  gross: z.number(),
  inss: z.number(),
  irrf: z.number(),
  net: z.number(),
})
export const incomeResponse = z.object({
  settings: z.object({
    memberId: z.string().nullable(),
    memberName: z.string().nullable(),
    calculateTaxes: z.boolean(),
    dependents: z.number(),
    salaryPayDay: z.number().nullable(),
    balanceDate: z.string().nullable(),
    emergencyReserve: z.number().nullable(),
    saveSurplus: z.boolean(),
    cdiAnnualRate: z.number().nullable(),
    cdiPercentage: z.number().nullable(),
  }),
  salaries: z.array(salaryResponse),
  deductions: z.array(deductionResponse),
  extras: z.array(extraIncomeResponse),
})
const cashEventResponse = z.object({
  id: z.string(),
  date: z.string(),
  type: z.enum(['salary', 'extra', 'card', 'fixed']),
  label: z.string(),
  amount: z.number(),
  isEstimated: z.boolean().optional(),
  extraKind: extraIncomeKindSchema.optional(),
})
const salaryBreakdownResponse = z.object({
  gross: z.number(),
  inss: z.number(),
  irrf: z.number(),
  deductions: z.number(),
  net: z.number(),
  workedDays: z.number(),
  payDate: z.string(),
})
const flowResponse = z.object({
  openingBalance: z.number(),
  receipts: z.array(cashEventResponse),
  receiptsTotal: z.number(),
  result: z.number(),
  closingBalance: z.number(),
  lowestBalance: z.number(),
  lowestBalanceDate: z.string().nullable(),
  reserveOpening: z.number().nullable(),
  reserveClosing: z.number().nullable(),
  reserveUsed: z.number(),
  reserveWithdrawals: z.array(
    z.object({ eventId: z.string(), date: z.string(), amount: z.number() }),
  ),
  reserveDepletedOn: z.string().nullable(),
  /** Sent to the reserve on salary day; null = nothing sent */
  reserveDeposit: z.object({ date: z.string(), amount: z.number() }).nullable(),
  /** Part of the surplus kept in the account for the next cycle; null = nothing kept */
  reserveRetained: z
    .object({ date: z.string(), amount: z.number(), shortfallDate: z.string().nullable() })
    .nullable(),
  /** Yield credited on the last day of the month (0 = not tracked / no rate) */
  reserveYield: z.number(),
})
export const projectionMonthResponse = z.object({
  month: z.number(),
  year: z.number(),
  bills: z.array(cashEventResponse),
  billsTotal: z.number(),
  hasEstimated: z.boolean(),
  salary: salaryBreakdownResponse,
  salaryWithoutExtras: salaryBreakdownResponse,
  withExtras: flowResponse,
  withoutExtras: flowResponse,
})
export const projectionResponse = z.object({
  memberId: z.string().nullable(),
  /** Date the opening balance refers to; events on/before it are already in the balance */
  balanceDate: z.string(),
  /** Reserve balance on balanceDate; null = not tracked (no limit) */
  emergencyReserve: z.number().nullable(),
  /** User's surplus/yield settings (rates in hundredths of a percent) */
  reserveRule: z.object({
    /** false = period before the reserve month: no deposit or yield simulated, whatever the settings */
    simulated: z.boolean(),
    saveSurplus: z.boolean(),
    cdiAnnualRate: z.number().nullable(),
    cdiPercentage: z.number().nullable(),
  }),
  months: z.array(projectionMonthResponse),
})

export type UpdateIncomeSettingsInput = z.infer<typeof updateIncomeSettingsDto>
export type UpsertSalaryInput = z.infer<typeof upsertSalaryDto>
export type CreateDeductionInput = z.infer<typeof createDeductionDto>
export type UpdateDeductionInput = z.infer<typeof updateDeductionDto>
export type CreateExtraIncomeInput = z.infer<typeof createExtraIncomeDto>
export type UpdateExtraIncomeInput = z.infer<typeof updateExtraIncomeDto>
export type ProjectionQuery = z.infer<typeof projectionQueryDto>
export type VacationEstimateQuery = z.infer<typeof vacationEstimateQueryDto>
export type VacationEstimateView = z.infer<typeof vacationEstimateResponse>
export type IncomeView = z.infer<typeof incomeResponse>
export type ProjectionView = z.infer<typeof projectionResponse>
