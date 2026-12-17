import { z } from 'zod'

import { apiRequest } from '@/lib/api-client'

export const PendingEstimateSchema = z.object({
  fixedExpenseId: z.string(),
  name: z.string(),
  number: z.number(),
  // Strict date: a malformed value fails the parse (alert hidden) instead of breaking the render
  dueDate: z.iso.date(),
  amount: z.number(),
  isOverdue: z.boolean(),
})

export type PendingEstimate = z.infer<typeof PendingEstimateSchema>

const GetPendingEstimatesResponse = z.object({ items: z.array(PendingEstimateSchema) })

/** Variable bills still estimated that are due within 7 days or overdue. */
export async function getPendingEstimates() {
  const data = await apiRequest('/api/fixed-expenses/pending-estimates')
  return GetPendingEstimatesResponse.parse(data)
}
