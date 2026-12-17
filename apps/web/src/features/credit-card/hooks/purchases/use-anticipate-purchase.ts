import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import { anticipatePurchase } from '@/features/credit-card/api/anticipate-purchase'
import { invoiceKeys } from '@/features/credit-card/hooks/invoice'
import { usePurchasesFilter } from '@/hooks/use-purchases-filter'
import { formatPrice } from '@/lib/utils'

export function useAnticipatePurchase(cardId: string) {
  const queryClient = useQueryClient()
  const { month, year } = usePurchasesFilter()

  return useMutation({
    mutationFn: anticipatePurchase,
    onSuccess: async result => {
      const keys = [
        ['cards', cardId, 'purchases', month, year],
        ['cards', cardId, 'month-total-amount', month, year],
        ['cards', cardId, 'total-amount-used'],
        invoiceKeys.all(cardId),
        ['credit-cards'],
      ]
      await Promise.all(keys.map(key => queryClient.invalidateQueries({ queryKey: key })))

      const paid = formatPrice(result.anticipatedAmount / 100)
      toast.success(
        result.discount > 0
          ? `${result.installmentsAnticipated} parcela(s) antecipada(s) por ${paid} · desconto de ${formatPrice(result.discount / 100)}.`
          : `${result.installmentsAnticipated} parcela(s) antecipada(s) · ${paid}.`,
      )
    },
    onError: error => {
      toast.error(error.message)
    },
  })
}
