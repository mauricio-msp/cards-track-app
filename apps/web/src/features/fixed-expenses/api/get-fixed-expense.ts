import { z } from 'zod'

import {
  FixedExpenseInstallmentSchema,
  FixedExpenseSummarySchema,
} from '@/features/fixed-expenses/api/schemas'
import { apiRequest } from '@/lib/api-client'

const GetFixedExpenseResponse = z.object({
  fixedExpense: FixedExpenseSummarySchema,
  installments: z.array(FixedExpenseInstallmentSchema),
})

export async function getFixedExpense(id: string) {
  const data = await apiRequest(`/api/fixed-expenses/${id}`)
  return GetFixedExpenseResponse.parse(data)
}
