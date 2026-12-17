import { z } from 'zod'

import { apiRequest } from '@/lib/api-client'

export const editLockReasonSchema = z.enum(['anticipated', 'invoice_paid', 'invoice_closed'])

export const PurchaseEditContext = z.object({
  purchaseId: z.string(),
  cardId: z.string(),
  description: z.string(),
  category: z.string().nullable(),
  /** `YYYY-MM-DD` */
  purchaseDate: z.string(),
  installmentsCount: z.number(),
  kind: z.enum(['purchase', 'loan']),
  subscriptionId: z.string().nullable(),
  /** Current amount of the linked subscription (cents); null when it is inactive. */
  subscriptionAmount: z.number().nullable(),
  members: z.array(
    z.object({
      memberId: z.string(),
      name: z.string(),
      /** Member's total across their installments (cents). */
      amount: z.number(),
      installmentAmount: z.number(),
      startInstallment: z.number(),
      endInstallment: z.number(),
    }),
  ),
  lock: z.object({
    financialLocked: z.boolean(),
    reason: editLockReasonSchema.nullable(),
  }),
})

export type PurchaseEditContext = z.infer<typeof PurchaseEditContext>
export type EditLockReason = z.infer<typeof editLockReasonSchema>

/** Everything the edit dialog needs, including whether money fields are locked. */
export async function getPurchaseEditContext(pmId: string) {
  const data = await apiRequest(`/api/purchases/${pmId}/edit-context`)
  return PurchaseEditContext.parse(data)
}
