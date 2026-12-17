import {
  hashKey,
  type QueryClient,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { toast } from 'sonner'

import {
  closeInvoice,
  getClosePreview,
  reopenInvoice,
} from '@/features/credit-card/api/invoice-closing'
import { invoiceKeys } from '@/features/credit-card/hooks/invoice/use-invoice'
import { MONTHS } from '@/helpers/months'

/** "Nenhuma compra …" / "1 compra passou …" / "3 compras passaram …" */
export function movedPurchasesText(n: number, singular: string, plural: string) {
  if (n === 0) return 'Nenhuma compra precisou ser movida.'
  return n === 1 ? `1 compra ${singular}.` : `${n} compras ${plural}.`
}

/**
 * Closing/reopening and partial payments change the card's invoice data (purchases,
 * totals, limit, invoice status), the sidebar status and the projection.
 */
export function invalidateCardInvoice(queryClient: QueryClient, cardId: string) {
  return Promise.all([
    // The close preview is per-dialog-opening (gcTime 0): don't refetch it here
    queryClient.invalidateQueries({
      queryKey: ['cards', cardId],
      predicate: query => query.queryHash !== hashKey(invoiceKeys.closePreview(cardId)),
    }),
    queryClient.invalidateQueries({ queryKey: ['credit-cards'] }),
    queryClient.invalidateQueries({ queryKey: ['projection'] }),
  ])
}

/** Preview of closing today - fetched only while the confirmation is open. */
export function useClosePreview(cardId: string, enabled: boolean) {
  return useQuery({
    queryKey: invoiceKeys.closePreview(cardId),
    queryFn: () => getClosePreview(cardId),
    enabled,
    // Always fresh: a cached preview could describe a state that no longer applies
    staleTime: 0,
    gcTime: 0,
  })
}

export function useCloseInvoice(cardId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => closeInvoice(cardId),
    onSuccess: async result => {
      await invalidateCardInvoice(queryClient, cardId)
      toast.success(
        `Fatura de ${MONTHS[result.month]}/${result.year} fechada. ${movedPurchasesText(result.affectedPurchases, 'passou para a fatura seguinte', 'passaram para a fatura seguinte')}`,
      )
    },
    onError: error => {
      toast.error(error.message || 'Falha ao fechar a fatura. Tente novamente.')
    },
  })
}

export function useReopenInvoice(cardId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (period: { month: number; year: number }) => reopenInvoice({ cardId, ...period }),
    onSuccess: async result => {
      await invalidateCardInvoice(queryClient, cardId)
      toast.success(
        `Fatura de ${MONTHS[result.month]}/${result.year} reaberta. ${movedPurchasesText(result.affectedPurchases, 'voltou para ela', 'voltaram para ela')}`,
      )
    },
    onError: error => {
      toast.error(error.message || 'Falha ao reabrir a fatura. Tente novamente.')
    },
  })
}
