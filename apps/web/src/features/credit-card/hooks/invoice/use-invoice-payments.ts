import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import {
  createInvoicePayment,
  deleteInvoicePayment,
  type InvoicePaymentInput,
  updateInvoicePayment,
} from '@/features/credit-card/api/invoice-payments'
import { invalidateCardInvoice } from '@/features/credit-card/hooks/invoice/use-invoice-closing'
import { formatPrice } from '@/lib/utils'

/** A partial payment changes the invoice total, the card limit, the sidebar status and the projection. */
export function useCreateInvoicePayment(cardId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: InvoicePaymentInput) => createInvoicePayment({ cardId, ...input }),
    onSuccess: async ({ payment }) => {
      await invalidateCardInvoice(queryClient, cardId)
      toast.success(
        `Pagamento de ${formatPrice(payment.amount / 100)} registrado. Limite liberado.`,
      )
    },
    onError: error => {
      toast.error(error.message || 'Falha ao registrar o pagamento. Tente novamente.')
    },
  })
}

export function useUpdateInvoicePayment(cardId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ paymentId, ...input }: InvoicePaymentInput & { paymentId: string }) =>
      updateInvoicePayment({ cardId, paymentId, ...input }),
    onSuccess: async () => {
      await invalidateCardInvoice(queryClient, cardId)
      toast.success('Pagamento atualizado.')
    },
    onError: error => {
      toast.error(error.message || 'Falha ao atualizar o pagamento. Tente novamente.')
    },
  })
}

export function useDeleteInvoicePayment(cardId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (paymentId: string) => deleteInvoicePayment({ cardId, paymentId }),
    onSuccess: async () => {
      await invalidateCardInvoice(queryClient, cardId)
      toast.success('Pagamento excluído.')
    },
    onError: error => {
      toast.error(error.message || 'Falha ao excluir o pagamento. Tente novamente.')
    },
  })
}
