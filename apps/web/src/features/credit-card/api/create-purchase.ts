import type { PurchasePayload } from '@/features/credit-card/lib/build-purchase-payload'
import { apiRequest } from '@/lib/api-client'

type CreatePurchaseRequest = Omit<PurchasePayload, 'kind' | 'isRecurring'> & {
  kind?: PurchasePayload['kind']
  isRecurring?: boolean
}

export async function createPurchase({
  cardId,
  members,
  category,
  description,
  purchaseDate,
  installmentsCount,
  isRecurring,
  billingDay,
  kind,
}: CreatePurchaseRequest) {
  await apiRequest('/api/purchases', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      cardId,
      members,
      category,
      description,
      purchaseDate,
      installmentsCount,
      isRecurring,
      billingDay,
      kind,
    }),
  })
}
