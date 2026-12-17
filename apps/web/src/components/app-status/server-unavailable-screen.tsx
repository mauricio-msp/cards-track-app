import { Loader, RotateCcw, ServerCrash } from 'lucide-react'
import { useEffect, useEffectEvent, useState } from 'react'

import { StatusScreen } from '@/components/app-status/status-screen'
import { Button } from '@/components/ui/button'

/** Seconds between automatic attempts while the API is down or still booting. */
export const SERVER_RETRY_SECONDS = 5

/**
 * The API did not answer: usually it (or the database container) is still starting.
 * Retries on its own every few seconds, with a manual "try now".
 */
export function ServerUnavailableScreen({ onRetry }: { onRetry: () => void | Promise<void> }) {
  const [secondsLeft, setSecondsLeft] = useState(SERVER_RETRY_SECONDS)
  const [isRetrying, setIsRetrying] = useState(false)

  const retry = async () => {
    setIsRetrying(true)
    try {
      await onRetry()
    } finally {
      setIsRetrying(false)
      setSecondsLeft(SERVER_RETRY_SECONDS)
    }
  }

  // Effect Event: reads the latest `onRetry` without restarting the countdown when it changes.
  const tick = useEffectEvent(() => {
    if (secondsLeft <= 1) void retry()
    else setSecondsLeft(seconds => seconds - 1)
  })

  // Paused while an attempt is in flight; restarts (fresh countdown) once it settles.
  useEffect(() => {
    if (isRetrying) return
    const timer = setInterval(tick, 1000)
    return () => clearInterval(timer)
  }, [isRetrying])

  return (
    <StatusScreen
      role="status"
      icon={<ServerCrash aria-hidden />}
      eyebrow="Servidor indisponível"
      title="Estamos acordando o servidor"
      description="O app ainda não conseguiu falar com a API. Se você acabou de iniciar o projeto, ela pode estar subindo - tentaremos de novo sozinhos."
    >
      <p aria-live="polite" className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader className="size-4 animate-spin text-primary" aria-hidden />
        {isRetrying ? 'Conectando...' : `Nova tentativa em ${secondsLeft}s`}
      </p>
      <Button
        onClick={() => void retry()}
        disabled={isRetrying}
        className="cursor-pointer bg-brand-gradient bg-clip-border shadow-lg shadow-primary/25"
      >
        <RotateCcw />
        Tentar agora
      </Button>
    </StatusScreen>
  )
}
