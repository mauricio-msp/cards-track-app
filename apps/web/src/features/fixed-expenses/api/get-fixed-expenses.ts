import { z } from 'zod'

import { FixedExpenseSummarySchema } from '@/features/fixed-expenses/api/schemas'
import { apiRequest } from '@/lib/api-client'

const GetFixedExpensesResponse = z.object({
  fixedExpenses: z.array(FixedExpenseSummarySchema),
})

export async function getFixedExpenses() {
  const data = await apiRequest('/api/fixed-expenses')
  return GetFixedExpensesResponse.parse(data)
}
