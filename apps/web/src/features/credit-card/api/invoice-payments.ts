import { z } from 'zod'

import { InvoicePaymentSchema } from '@/features/credit-card/api/get-invoice'
import { apiRequest } from '@/lib/api-client'

const PaymentResponse = z.object({ payment: InvoicePaymentSchema })

export type InvoicePaymentInput = { amount: number; paidAt: string }

/** Partial payment on the open invoice - the server picks the invoice (RF-9). */
export async function createInvoicePayment({
  cardId,
  ...body
}: InvoicePaymentInput & { cardId: string }) {
  const data = await apiRequest(`/api/cards/${cardId}/invoice/payments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  return PaymentResponse.parse(data)
}

export async function updateInvoicePayment({
  cardId,
  paymentId,
  ...body
}: InvoicePaymentInput & { cardId: string; paymentId: string }) {
  const data = await apiRequest(`/api/cards/${cardId}/invoice/payments/${paymentId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  return PaymentResponse.parse(data)
}

export async function deleteInvoicePayment({
  cardId,
  paymentId,
}: {
  cardId: string
  paymentId: string
}) {
  await apiRequest(`/api/cards/${cardId}/invoice/payments/${paymentId}`, { method: 'DELETE' })
}
