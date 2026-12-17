import { queryOptions, useQuery, useSuspenseQuery } from '@tanstack/react-query'

import { getFixedExpense } from '@/features/fixed-expenses/api/get-fixed-expense'
import { getFixedExpenses } from '@/features/fixed-expenses/api/get-fixed-expenses'
import { getMemberFixedExpenses } from '@/features/fixed-expenses/api/get-member-fixed-expenses'
import { getPendingEstimates } from '@/features/fixed-expenses/api/get-pending-estimates'
import { usePurchasesFilter } from '@/hooks/use-purchases-filter'

export const fixedExpensesKeys = {
  all: ['fixed-expenses'] as const,
  detail: (id: string) => ['fixed-expenses', id] as const,
  // Under the `all` prefix: every fixed-expense mutation invalidates it too
  pendingEstimates: ['fixed-expenses', 'pending-estimates'] as const,
  member: (memberId: string, month?: number, year?: number) =>
    ['fixed-expenses', 'member', memberId, month, year] as const,
}

export function useFixedExpenses() {
  return useSuspenseQuery({
    queryKey: fixedExpensesKeys.all,
    queryFn: getFixedExpenses,
    refetchOnWindowFocus: false,
  })
}

export function useFixedExpense(id: string) {
  return useSuspenseQuery({
    queryKey: fixedExpensesKeys.detail(id),
    queryFn: () => getFixedExpense(id),
    refetchOnWindowFocus: false,
  })
}

function memberFixedExpensesOptions(memberId: string, month?: number, year?: number) {
  return queryOptions({
    queryKey: fixedExpensesKeys.member(memberId, month, year),
    queryFn: () => getMemberFixedExpenses({ memberId, month, year }),
    refetchOnWindowFocus: false,
  })
}

/**
 * Non-suspense on purpose: the member screen shows these as extra cards next to the credit cards,
 * so a slow or failing fixed-expenses request must never block or replace the cards (degrades to []).
 * Called before the cards' suspense query, both requests run in parallel.
 */
export function useMemberFixedExpenses(memberId: string) {
  const { month, year } = usePurchasesFilter()
  const query = useQuery(memberFixedExpensesOptions(memberId, month, year))
  return { ...query, items: query.data?.items ?? [] }
}

/**
 * Non-suspense: the reminder is secondary to the list, so loading or failing must never block
 * the page (the alert simply does not render).
 */
export function usePendingEstimates() {
  const query = useQuery({
    queryKey: fixedExpensesKeys.pendingEstimates,
    queryFn: getPendingEstimates,
    refetchOnWindowFocus: false,
  })
  return { ...query, items: query.data?.items ?? [] }
}
