import { z } from 'zod'

import { purchaseKind } from '@/db/schema'
import { loanShapeIssues } from '@/modules/purchases/domain/loan-rules'

export const purchaseKindSchema = z.enum(purchaseKind.enumValues)

const purchaseMembersSchema = z
  .array(
    z.object({
      id: z.string().uuid('Membro inválido'),
      name: z.string(),
      amount: z.coerce
        .number({ error: 'Informe o valor do membro' })
        .int('O valor deve ser informado em centavos')
        .positive('Informe um valor maior que zero'),
      startInstallment: z.coerce
        .number({ error: 'Informe a parcela inicial' })
        .int('A parcela inicial deve ser um número inteiro')
        .min(1, 'A parcela inicial deve ser ao menos 1')
        .optional(),
      endInstallment: z.coerce
        .number({ error: 'Informe a parcela final' })
        .int('A parcela final deve ser um número inteiro')
        .min(1, 'A parcela final deve ser ao menos 1')
        .optional()
        .nullable(),
    }),
  )
  .min(1, 'Selecione ao menos um membro')

export const createPurchaseDto = z
  .object({
    cardId: z.string().uuid(),
    members: purchaseMembersSchema,
    category: z.string(),
    description: z.string(),
    installmentsCount: z.coerce.number().int().min(1),
    purchaseDate: z.string(),
    isRecurring: z.boolean().optional().default(false),
    billingDay: z.coerce.number().int().min(1).max(31).optional(),
    kind: purchaseKindSchema.optional().default('purchase'),
  })
  .superRefine((data, ctx) => {
    // A subscription is billed once a month: each charge is a single installment.
    if (data.isRecurring && data.installmentsCount > 1) {
      ctx.addIssue({
        code: 'custom',
        path: ['installmentsCount'],
        message: 'Assinatura recorrente não pode ser parcelada',
      })
    }

    if (data.kind !== 'loan') return

    if (data.isRecurring) {
      ctx.addIssue({
        code: 'custom',
        path: ['isRecurring'],
        message: 'Empréstimo não pode ser recorrente',
      })
    }
    for (const issue of loanShapeIssues(data)) ctx.addIssue({ code: 'custom', ...issue })
  })

/**
 * Edit of a purchase (RF-12 to RF-21). Card, kind and recurrence never change; shape
 * rules that depend on the stored purchase (loan, subscription charge) run in the use case.
 */
export const updatePurchaseDto = z.object({
  members: purchaseMembersSchema,
  category: z.string(),
  description: z.string().trim().min(1, 'Informe a descrição'),
  installmentsCount: z.coerce
    .number({ error: 'Informe o número de parcelas' })
    .int('O número de parcelas deve ser um número inteiro')
    .min(1, 'A compra deve ter ao menos 1 parcela'),
  purchaseDate: z.iso.date('Data da compra inválida'),
  /** Subscription charge only: also adjust the next charges to the new amount (RF-13, RF-14). */
  applyToSubscription: z.boolean().optional().default(false),
})

export const updatePurchaseResultSchema = z.object({
  purchaseId: z.string(),
  financial: z.boolean(),
  appliedToSubscription: z.boolean(),
  message: z.string(),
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

export const purchaseEditContextSchema = z.object({
  purchaseId: z.string(),
  cardId: z.string(),
  description: z.string(),
  category: z.string().nullable(),
  purchaseDate: z.string(),
  installmentsCount: z.number(),
  kind: purchaseKindSchema,
  subscriptionId: z.string().nullable(),
  subscriptionAmount: z.number().nullable(),
  members: z.array(
    z.object({
      memberId: z.string(),
      name: z.string(),
      amount: z.number(),
      installmentAmount: z.number(),
      startInstallment: z.number(),
      endInstallment: z.number(),
    }),
  ),
  lock: z.object({
    financialLocked: z.boolean(),
    reason: z.enum(['anticipated', 'invoice_paid', 'invoice_closed']).nullable(),
  }),
})

export type CreatePurchaseInput = z.infer<typeof createPurchaseDto>
export type UpdatePurchaseBody = z.infer<typeof updatePurchaseDto>
export type AnticipatePurchaseInput = z.infer<typeof anticipatePurchaseDto>
