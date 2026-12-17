import { z } from 'zod'

import { InvoiceStatusSchema } from '@/features/credit-card/api/get-invoice'
import { apiRequest } from '@/lib/api-client'

export const CreditCardSchema = z.object({
  id: z.string(),
  name: z.string(),
  limit: z.coerce.number(),
  closingOffsetDays: z.coerce.number(),
  dueDay: z.coerce.number(),
  anticipationMode: z.enum(['none', 'gap', 'tail']),
  /** Status of the current invoice (the next one to be due) */
  currentInvoice: z.object({
    status: InvoiceStatusSchema,
    closingDate: z.string(),
    closedManually: z.boolean(),
  }),
})

export const CreditCardListResponse = z.object({
  cards: z.array(CreditCardSchema),
})

export async function getCards() {
  const data = await apiRequest('/api/cards')
  return CreditCardListResponse.parse(data)
}
