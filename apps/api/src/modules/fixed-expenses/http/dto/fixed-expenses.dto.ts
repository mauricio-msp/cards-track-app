import { z } from 'zod'

import { fixedExpenseKind } from '@/db/schema'

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Data deve estar no formato AAAA-MM-DD')
  .refine(value => {
    // Round-trip check: rejects dates the engine would roll over (e.g. 2026-02-31 → 03-03)
    const parsed = new Date(`${value}T00:00:00Z`)
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
  }, 'Data inválida')

const amountInCents = z
  .number({ error: 'Valor deve ser um número' })
  .int('Valor deve ser em centavos (inteiro)')
  .positive('Valor deve ser maior que zero')

export const fixedExpenseKindSchema = z.enum(fixedExpenseKind.enumValues, {
  error: 'Tipo de despesa fixa inválido',
})

export const createFixedExpenseDto = z
  .object({
    memberId: z.string().uuid('Membro inválido'),
    name: z.string().trim().min(1, 'Nome é obrigatório').max(120, 'Nome muito longo'),
    // installment = N parcelas (financiamento); recurring = todo mês, sem fim (internet, aluguel)
    kind: fixedExpenseKindSchema.optional().default('installment'),
    /** Recurring only: amount changes every month (power, water) and future months stay estimated */
    variableAmount: z.boolean({ error: 'Valor variável inválido' }).optional().default(false),
    dueDay: z
      .number({ error: 'Dia de vencimento inválido' })
      .int('Dia de vencimento inválido')
      .min(1, 'Dia de vencimento deve ser entre 1 e 31')
      .max(31, 'Dia de vencimento deve ser entre 1 e 31'),
    firstDueDate: isoDate,
    installmentsCount: z
      .number({ error: 'Quantidade de parcelas inválida' })
      .int('Quantidade de parcelas inválida')
      .min(1, 'Quantidade de parcelas deve ser entre 1 e 480')
      .max(480, 'Quantidade de parcelas deve ser entre 1 e 480')
      .optional(),
    amount: amountInCents,
    /** Installments already paid before registering (marked as paid on creation) */
    paidInstallments: z
      .number({ error: 'Parcelas pagas inválido' })
      .int('Parcelas pagas inválido')
      .min(0, 'Parcelas pagas inválido')
      .optional(),
  })
  .superRefine((data, ctx) => {
    if (
      data.paidInstallments !== undefined &&
      (data.kind === 'recurring' ||
        (data.installmentsCount !== undefined && data.paidInstallments > data.installmentsCount))
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['paidInstallments'],
        message: 'Parcelas pagas não pode passar do total de parcelas',
      })
    }
    if (data.variableAmount && data.kind !== 'recurring') {
      ctx.addIssue({
        code: 'custom',
        path: ['variableAmount'],
        message: 'Valor variável só vale para despesa recorrente',
      })
    }
    if (data.kind === 'installment' && data.installmentsCount === undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['installmentsCount'],
        message: 'Quantidade de parcelas deve ser entre 1 e 480',
      })
    }
  })

export const endRecurringDto = z.object({
  /** Last due date kept; later unpaid months are removed */
  lastDueDate: isoDate,
})

export const updateFixedExpenseDto = z
  .object({
    name: z.string().trim().min(1, 'Nome é obrigatório').max(120, 'Nome muito longo').optional(),
    memberId: z.string().uuid('Membro inválido').optional(),
    /** Recurring only: switches between fixed and variable amount */
    variableAmount: z.boolean({ error: 'Valor variável inválido' }).optional(),
  })
  .refine(
    data =>
      data.name !== undefined || data.memberId !== undefined || data.variableAmount !== undefined,
    { message: 'Informe ao menos um campo para atualizar' },
  )

export const updateFixedExpenseInstallmentDto = z
  .object({
    amount: amountInCents.optional(),
    paid: z.boolean().optional(),
    /** Variable bills only: the real due date of this month (power never falls on a fixed day) */
    dueDate: isoDate.optional(),
  })
  .refine(
    data => data.amount !== undefined || data.paid !== undefined || data.dueDate !== undefined,
    {
      message: 'Informe o valor ou o status de pagamento',
    },
  )

export const memberFixedExpensesQueryDto = z.object({
  month: z.coerce
    .number()
    .int('Mês inválido')
    .min(0, 'Mês inválido')
    .max(11, 'Mês inválido')
    .optional(),
  year: z.coerce
    .number()
    .int('Ano inválido')
    .min(2000, 'Ano inválido')
    .max(2100, 'Ano inválido')
    .optional(),
})

export const fixedExpenseIdParams = z.object({ id: z.string().uuid('Despesa fixa inválida') })
export const fixedExpenseInstallmentParams = z.object({
  id: z.string().uuid('Despesa fixa inválida'),
  number: z.coerce.number().int('Parcela inválida').min(1, 'Parcela inválida'),
})
export const memberIdParams = z.object({ memberId: z.string().uuid('Membro inválido') })

// Response schemas
export const installmentResponse = z.object({
  number: z.number(),
  dueDate: z.string(),
  amount: z.number(),
  isEstimated: z.boolean(),
  paidAt: z.string().nullable(),
})

export const fixedExpenseSummaryResponse = z.object({
  id: z.string(),
  name: z.string(),
  kind: fixedExpenseKindSchema,
  variableAmount: z.boolean(),
  endedOn: z.string().nullable(),
  memberId: z.string(),
  memberName: z.string(),
  dueDay: z.number(),
  firstDueDate: z.string(),
  installmentsCount: z.number().nullable(),
  createdAt: z.string(),
  paidCount: z.number(),
  paidAmount: z.number(),
  remainingAmount: z.number(),
  hasEstimatedRemaining: z.boolean(),
  nextInstallment: z
    .object({
      number: z.number(),
      dueDate: z.string(),
      amount: z.number(),
      isEstimated: z.boolean(),
    })
    .nullable(),
})

export const pendingEstimateResponse = z.object({
  fixedExpenseId: z.string(),
  name: z.string(),
  number: z.number(),
  dueDate: z.string(),
  amount: z.number(),
  isOverdue: z.boolean(),
})

export const memberFixedExpenseItemResponse = z.object({
  fixedExpenseId: z.string(),
  name: z.string(),
  kind: fixedExpenseKindSchema,
  variableAmount: z.boolean(),
  installmentsCount: z.number().nullable(),
  installment: installmentResponse,
})

export type CreateFixedExpenseInput = z.infer<typeof createFixedExpenseDto>
export type EndRecurringInput = z.infer<typeof endRecurringDto>
export type UpdateFixedExpenseInput = z.infer<typeof updateFixedExpenseDto>
export type UpdateFixedExpenseInstallmentInput = z.infer<typeof updateFixedExpenseInstallmentDto>
export type MemberFixedExpensesQuery = z.infer<typeof memberFixedExpensesQueryDto>
export type FixedExpenseSummary = z.infer<typeof fixedExpenseSummaryResponse>
export type InstallmentView = z.infer<typeof installmentResponse>
export type MemberFixedExpenseItem = z.infer<typeof memberFixedExpenseItemResponse>
export type PendingEstimateView = z.infer<typeof pendingEstimateResponse>
