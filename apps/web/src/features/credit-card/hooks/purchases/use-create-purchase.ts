import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import { createPurchase } from '@/features/credit-card/api'
import { invoiceKeys } from '@/features/credit-card/hooks/invoice'
import { usePurchasesFilter } from '@/hooks/use-purchases-filter'

export function useCreatePurchase(cardId: string) {
  const queryClient = useQueryClient()
  const { month, year } = usePurchasesFilter()

  return useMutation({
    mutationFn: createPurchase,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['cards', cardId, 'purchases', month, year] }),
        queryClient.invalidateQueries({
          queryKey: ['cards', cardId, 'month-total-amount', month, year],
        }),
        queryClient.invalidateQueries({ queryKey: ['cards', cardId, 'total-amount-used'] }),
        queryClient.invalidateQueries({ queryKey: invoiceKeys.all(cardId) }),
        queryClient.invalidateQueries({ queryKey: ['credit-cards'] }),
        queryClient.invalidateQueries({ queryKey: ['subscriptions'] }),
      ])
    },
    onError: error => {
      // e.g. "Limite insuficiente. Disponível: R$…" - the user must see why it failed.
      toast.error(error.message || 'Não foi possível adicionar a despesa.')
    },
  })
}
