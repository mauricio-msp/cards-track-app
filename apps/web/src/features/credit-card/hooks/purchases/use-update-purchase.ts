import { useMutation, useQueryClient } from '@tanstack/react-query'

import { updatePurchase } from '@/features/credit-card/api'
import { invoiceKeys } from '@/features/credit-card/hooks/invoice'
import { usePurchasesFilter } from '@/hooks/use-purchases-filter'

export function useUpdatePurchase(cardId: string) {
  const queryClient = useQueryClient()
  const { month, year } = usePurchasesFilter()

  return useMutation({
    mutationFn: updatePurchase,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['cards', cardId, 'purchases', month, year] }),
        queryClient.invalidateQueries({
          queryKey: ['cards', cardId, 'month-total-amount', month, year],
        }),
        queryClient.invalidateQueries({ queryKey: ['cards', cardId, 'total-amount-used'] }),
        queryClient.invalidateQueries({ queryKey: invoiceKeys.all(cardId) }),
        queryClient.invalidateQueries({ queryKey: ['credit-cards'] }),
      ])
    },
    onError: (error: Error) => {
      console.error('Falha ao atualizar despesa:', error)
    },
  })
}
