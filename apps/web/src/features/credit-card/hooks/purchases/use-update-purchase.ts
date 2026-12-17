import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import { updatePurchase } from '@/features/credit-card/api'
import { PURCHASE_AFFECTED_KEYS } from '@/features/credit-card/lib/purchase-affected-keys'

/**
 * Saves a purchase edit. A new date can move the installments to other months and
 * invoices, so every purchase-derived query is refreshed, not only the visible month.
 */
export function useUpdatePurchase() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: updatePurchase,
    onSuccess: async ({ appliedToSubscription }) => {
      const keys = appliedToSubscription
        ? [...PURCHASE_AFFECTED_KEYS, ['subscriptions']]
        : PURCHASE_AFFECTED_KEYS
      await Promise.all(keys.map(queryKey => queryClient.invalidateQueries({ queryKey })))
      toast.success(
        appliedToSubscription
          ? 'Despesa atualizada. As próximas cobranças usarão o novo valor.'
          : 'Despesa atualizada.',
      )
    },
    onError: error => {
      // e.g. "Fatura paga - só descrição e categoria podem ser alteradas" (409).
      toast.error(error.message || 'Não foi possível atualizar a despesa.')
    },
  })
}
