import { Loader } from 'lucide-react'

import { StatusScreen } from '@/components/app-status/status-screen'

/** Shown by the router when a route takes longer than `defaultPendingMs` to load. */
export function PendingScreen() {
  return (
    <StatusScreen
      role="status"
      icon={<Loader className="animate-spin" aria-hidden />}
      title="Carregando..."
      description="Preparando suas informações. Isso leva só um instante."
    />
  )
}
