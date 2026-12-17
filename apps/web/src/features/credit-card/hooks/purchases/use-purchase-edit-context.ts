import { useQuery } from '@tanstack/react-query'

import { getPurchaseEditContext } from '@/features/credit-card/api/get-purchase-edit-context'

export const purchaseEditContextKey = (pmId: string) => ['purchases', pmId, 'edit-context'] as const

/**
 * Loads the purchase being edited only while the dialog is open. Dropped from the cache
 * on close (`gcTime: 0`) so the form never starts from a stale copy: the lock depends on
 * invoices that may have closed since.
 */
export function usePurchaseEditContext(pmId: string, { enabled }: { enabled: boolean }) {
  return useQuery({
    queryKey: purchaseEditContextKey(pmId),
    queryFn: () => getPurchaseEditContext(pmId),
    enabled,
    gcTime: 0,
    refetchOnWindowFocus: false,
  })
}
