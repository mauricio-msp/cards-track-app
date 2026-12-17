import { z } from 'zod'

import { MemberFixedExpenseItemSchema } from '@/features/fixed-expenses/api/schemas'
import { apiRequest, apiUrl } from '@/lib/api-client'

const GetMemberFixedExpensesResponse = z.object({
  items: z.array(MemberFixedExpenseItemSchema),
})

type GetMemberFixedExpensesParams = {
  memberId: string
  /** 0-based month, same convention as the purchases filter */
  month?: number
  year?: number
}

export async function getMemberFixedExpenses({
  memberId,
  month,
  year,
}: GetMemberFixedExpensesParams) {
  const url = apiUrl(`/api/fixed-expenses/members/${memberId}`)
  if (month !== undefined) url.searchParams.set('month', String(month))
  if (year !== undefined) url.searchParams.set('year', String(year))

  const data = await apiRequest(url)
  return GetMemberFixedExpensesResponse.parse(data)
}
