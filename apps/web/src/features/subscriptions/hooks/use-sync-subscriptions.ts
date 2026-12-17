import { useMutation, useQueryClient } from '@tanstack/react-query'

import { PURCHASE_AFFECTED_KEYS } from '@/features/credit-card/lib/purchase-affected-keys'
import { syncSubscriptions } from '@/features/subscriptions/api/sync-subscriptions'

/**
 * Query prefixes a new charge can change: every purchase-derived query (the sync does
 * not say which cards got charges) plus the subscriptions list. The public member page
 * lives outside `/_app` and loads fresh on its own.
 */
export const SYNC_AFFECTED_KEYS = [...PURCHASE_AFFECTED_KEYS, ['subscriptions']] as const

export function useSyncSubscriptions() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: syncSubscriptions,
    onSuccess: async ({ created }) => {
      if (created === 0) return
      await Promise.all(
        SYNC_AFFECTED_KEYS.map(queryKey => queryClient.invalidateQueries({ queryKey })),
      )
    },
    // Background work the user never asked for: a failure must not interrupt them (RF-11).
    onError: error => console.error('Falha ao gerar cobranças de assinaturas', error),
  })
}
