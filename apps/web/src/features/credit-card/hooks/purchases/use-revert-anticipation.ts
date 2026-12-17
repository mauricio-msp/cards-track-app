import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import { revertAnticipation } from '@/features/credit-card/api/revert-anticipation'
import { formatPrice } from '@/lib/utils'

export function useRevertAnticipation(cardId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: revertAnticipation,
    onSuccess: async result => {
      // Installments return to their original invoices (other months), so refresh every card query.
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['cards', cardId] }),
        queryClient.invalidateQueries({ queryKey: ['credit-cards'] }),
      ])
      toast.success(
        `Antecipação desfeita: ${result.installmentsReverted} parcela(s) · ${formatPrice(result.revertedAmount / 100)} devolvido(s) às faturas originais.`,
      )
    },
    onError: error => {
      toast.error(error.message)
    },
  })
}
