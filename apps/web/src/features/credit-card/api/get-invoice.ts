import { z } from 'zod'

import { apiRequest, apiUrl } from '@/lib/api-client'

export const InvoiceStatusSchema = z.enum(['open', 'closed', 'paid'])

export const InvoicePaymentSchema = z.object({
  id: z.string(),
  amount: z.number(),
  paidAt: z.string(),
})

export const InvoiceSchema = z.object({
  month: z.number(),
  year: z.number(),
  status: InvoiceStatusSchema,
  dueDate: z.string(),
  closingDate: z.string(),
  naturalClosingDate: z.string(),
  closedManually: z.boolean(),
  grossTotal: z.number(),
  paymentsTotal: z.number(),
  netTotal: z.number(),
  /** Excess paid on earlier invoices, applied to this one (cents) */
  creditIn: z.number(),
  /** Excess paid beyond this invoice, carried to the next one (cents) */
  creditOut: z.number(),
  payments: z.array(InvoicePaymentSchema),
  canClose: z.boolean(),
  canReopen: z.boolean(),
  canAddPayment: z.boolean(),
  /** Payments can be edited/deleted while the invoice is the open one */
  canEditPayments: z.boolean(),
})

export type Invoice = z.infer<typeof InvoiceSchema>
export type InvoiceStatus = z.infer<typeof InvoiceStatusSchema>
export type InvoicePayment = z.infer<typeof InvoicePaymentSchema>

const GetInvoiceResponse = z.object({ invoice: InvoiceSchema })

export async function getInvoice({
  cardId,
  month,
  year,
}: {
  cardId: string
  month?: number
  year?: number
}) {
  const url = apiUrl(`/api/cards/${cardId}/invoice`)
  if (year !== undefined) url.searchParams.set('year', String(year))
  if (month !== undefined) url.searchParams.set('month', String(month))
  const data = await apiRequest(url)
  return GetInvoiceResponse.parse(data)
}
