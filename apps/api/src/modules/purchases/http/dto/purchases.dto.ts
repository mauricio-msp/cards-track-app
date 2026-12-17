import { z } from 'zod'

import { purchaseKind } from '@/db/schema'

export const purchaseKindSchema = z.enum(purchaseKind.enumValues)

export const createPurchaseDto = z
  .object({
    cardId: z.string().uuid(),
    members: z.array(
      z.object({
        id: z.string().uuid(),
        name: z.string(),
        amount: z.coerce.number().int().positive(),
        startInstallment: z.coerce.number().int().min(1).optional(),
        endInstallment: z.coerce.number().int().min(1).optional().nullable(),
      }),
    ),
    category: z.string(),
    description: z.string(),
    installmentsCount: z.coerce.number().int().min(1),
    purchaseDate: z.string(),
    isRecurring: z.boolean().optional().default(false),
    billingDay: z.coerce.number().int().min(1).max(31).optional(),
    kind: purchaseKindSchema.optional().default('purchase'),
  })
  .superRefine((data, ctx) => {
    if (data.kind !== 'loan') return

    if (data.isRecurring) {
      ctx.addIssue({
        code: 'custom',
        path: ['isRecurring'],
        message: 'Empréstimo não pode ser recorrente',
      })
    }
    if (data.members.length !== 1) {
      ctx.addIssue({
        code: 'custom',
        path: ['members'],
        message: 'Empréstimo deve ter exatamente um membro',
      })
      return
    }
    const [member] = data.members
    if (member.startInstallment != null || member.endInstallment != null) {
      ctx.addIssue({
        code: 'custom',
        path: ['members', 0],
        message: 'Empréstimo não aceita intervalo de parcelas por membro',
      })
    }
    // Loan installments are fixed: total must be exactly installment × count.
    if (member.amount % data.installmentsCount !== 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['members', 0, 'amount'],
        message: 'Valor total do empréstimo deve ser múltiplo da quantidade de prestações',
      })
    }
  })

export const anticipatePurchaseDto = z.object({
  anticipateCount: z.coerce
    .number({ error: 'Informe a quantidade de parcelas a antecipar' })
    .int('A quantidade de parcelas deve ser um número inteiro')
    .min(1, 'Antecipe ao menos 1 parcela'),
  // Total actually paid (cents) when the bank grants a discount; omitted = full value.
  paidAmount: z.coerce
    .number({ error: 'Valor pago inválido' })
    .int('Valor pago deve estar em centavos (número inteiro)')
    .positive('Valor pago deve ser maior que zero')
    .optional(),
})

export const purchaseCreateResultSchema = z.object({
  purchaseId: z.string(),
  cardId: z.string(),
  description: z.string(),
  category: z.string().nullable(),
  purchaseDate: z.string(),
  installmentsCount: z.number(),
  kind: purchaseKindSchema,
  members: z.array(
    z.object({
      purchaseMemberId: z.string(),
      memberId: z.string(),
      amount: z.number(),
      installmentAmount: z.number(),
      startInstallment: z.number(),
      endInstallment: z.number().nullable(),
    }),
  ),
})

export type CreatePurchaseInput = z.infer<typeof createPurchaseDto>
export type AnticipatePurchaseInput = z.infer<typeof anticipatePurchaseDto>
