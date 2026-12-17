import { z } from 'zod'

export const FixedExpenseKindSchema = z.enum(['installment', 'recurring'])
export type FixedExpenseKind = z.infer<typeof FixedExpenseKindSchema>

export const FixedExpenseInstallmentSchema = z.object({
  number: z.number(),
  dueDate: z.string(),
  amount: z.number(),
  isEstimated: z.boolean(),
  paidAt: z.string().nullable(),
})

export const FixedExpenseSummarySchema = z.object({
  id: z.string(),
  name: z.string(),
  kind: FixedExpenseKindSchema,
  variableAmount: z.boolean(),
  endedOn: z.string().nullable(),
  memberId: z.string(),
  memberName: z.string(),
  dueDay: z.number(),
  firstDueDate: z.string(),
  installmentsCount: z.number().nullable(), // null = recurring (no end)
  createdAt: z.string(),
  paidCount: z.number(),
  paidAmount: z.number(),
  remainingAmount: z.number(),
  hasEstimatedRemaining: z.boolean(),
  nextInstallment: FixedExpenseInstallmentSchema.omit({ paidAt: true }).nullable(),
})

export const MemberFixedExpenseItemSchema = z.object({
  fixedExpenseId: z.string(),
  name: z.string(),
  kind: FixedExpenseKindSchema,
  variableAmount: z.boolean(),
  installmentsCount: z.number().nullable(),
  installment: FixedExpenseInstallmentSchema,
})

export type FixedExpenseInstallment = z.infer<typeof FixedExpenseInstallmentSchema>
export type FixedExpenseSummary = z.infer<typeof FixedExpenseSummarySchema>
export type MemberFixedExpenseItem = z.infer<typeof MemberFixedExpenseItemSchema>
