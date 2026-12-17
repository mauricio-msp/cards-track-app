import type { ErrorComponentProps } from '@tanstack/react-router'
import { useRouter } from '@tanstack/react-router'

import { ErrorScreen } from '@/components/app-status/error-screen'
import { isNetworkError } from '@/components/app-status/is-network-error'
import { ServerUnavailableScreen } from '@/components/app-status/server-unavailable-screen'

/**
 * Router-level error screen. An unreachable API (e.g. still booting) gets the auto-retry screen;
 * anything else gets the generic one. Retrying re-runs the failed `beforeLoad`/loaders.
 */
export function RouteError({ error, reset }: ErrorComponentProps) {
  const router = useRouter()

  const retry = async () => {
    reset()
    await router.invalidate()
  }

  if (isNetworkError(error)) return <ServerUnavailableScreen onRetry={retry} />

  return <ErrorScreen error={error} onRetry={() => void retry()} />
}
