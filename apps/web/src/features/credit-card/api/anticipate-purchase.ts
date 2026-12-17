import { apiRequest } from '@/lib/api-client'

type AnticipatePurchaseParams = {
  purchaseMemberId: string
}

type AnticipatePurchaseRequest = {
  anticipateCount: number
  /** Total actually paid in cents when the bank granted a discount; omit for full value. */
  paidAmount?: number
}

export type AnticipatePurchaseResponse = {
  message: string
  anticipatedAmount: number
  installmentsAnticipated: number
  fullAmount: number
  discount: number
}

export async function anticipatePurchase({
  purchaseMemberId,
  anticipateCount,
  paidAmount,
}: AnticipatePurchaseParams & AnticipatePurchaseRequest) {
  return apiRequest<AnticipatePurchaseResponse>(`/api/purchases/${purchaseMemberId}/anticipate`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ anticipateCount, paidAmount }),
  })
}
