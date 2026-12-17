import { apiRequest } from '@/lib/api-client'

export type SyncSubscriptionsResponse = {
  /** Charges created by this run (missed months included). */
  created: number
  /** Subscriptions whose charge failed; the others were still processed. */
  failed: number
}

/** Generates the pending subscription charges of the signed-in user (idempotent). */
export function syncSubscriptions() {
  return apiRequest<SyncSubscriptionsResponse>('/api/subscriptions/sync', { method: 'POST' })
}
