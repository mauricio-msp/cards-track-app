import { z } from 'zod'

import { apiRequest } from '@/lib/api-client'

const ClosePreviewResponse = z.object({
  month: z.number(),
  year: z.number(),
  /** Effective closing date if closed now (today), `YYYY-MM-DD` */
  closingDate: z.string(),
  naturalClosingDate: z.string(),
  affectedPurchases: z.number(),
})

const CloseInvoiceResponse = z.object({
  month: z.number(),
  year: z.number(),
  closedAt: z.string(),
  affectedPurchases: z.number(),
})

const ReopenInvoiceResponse = z.object({
  month: z.number(),
  year: z.number(),
  affectedPurchases: z.number(),
})

export type ClosePreview = z.infer<typeof ClosePreviewResponse>

/** What closing the open invoice today would do (RF-7). */
export async function getClosePreview(cardId: string) {
  const data = await apiRequest(`/api/cards/${cardId}/invoice/close-preview`)
  return ClosePreviewResponse.parse(data)
}

/** Closes the open invoice today (RF-1). */
export async function closeInvoice(cardId: string) {
  const data = await apiRequest(`/api/cards/${cardId}/invoice/close`, { method: 'POST' })
  return CloseInvoiceResponse.parse(data)
}

/** Undoes a manual closing (RF-6). */
export async function reopenInvoice({
  cardId,
  month,
  year,
}: {
  cardId: string
  month: number
  year: number
}) {
  const data = await apiRequest(`/api/cards/${cardId}/invoice/reopen`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ month, year }),
  })
  return ReopenInvoiceResponse.parse(data)
}
