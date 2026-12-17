import { useEffect, useRef } from 'react'

import { useSyncSubscriptions } from '@/features/subscriptions/hooks/use-sync-subscriptions'

/**
 * Generates the pending subscription charges when the signed-in area opens (RF-1).
 * Renders nothing and never blocks navigation; the ref keeps StrictMode's second effect
 * run (dev) from firing a duplicate request.
 */
export function SubscriptionsSync() {
  const { mutate } = useSyncSubscriptions()
  const started = useRef(false)

  useEffect(() => {
    if (started.current) return
    started.current = true
    mutate()
  }, [mutate])

  return null
}
