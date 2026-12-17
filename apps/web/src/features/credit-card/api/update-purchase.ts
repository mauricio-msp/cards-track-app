import { apiRequest } from '@/lib/api-client'

/** Body of `PATCH /api/purchases/:pmId` (mirrors the API's `updatePurchaseDto`). */
export type UpdatePurchaseRequest = {
  pmId: string
  description: string
  category: string
  /** `YYYY-MM-DD` */
  purchaseDate: string
  installmentsCount: number
  members: Array<{
    id: string
    name: string
    /** Per-installment value × `installmentsCount` (cents), as the create form sends it. */
    amount: number
    startInstallment?: number
    endInstallment?: number
  }>
  /** Subscription charge only: also charge the new amount from the next month on. */
  applyToSubscription?: boolean
}

export type UpdatePurchaseResponse = {
  purchaseId: string
  /** Money changed: the member split was rebuilt (its purchase-member ids changed). */
  financial: boolean
  appliedToSubscription: boolean
  message: string
}

export function updatePurchase({ pmId, ...body }: UpdatePurchaseRequest) {
  return apiRequest<UpdatePurchaseResponse>(`/api/purchases/${pmId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}
