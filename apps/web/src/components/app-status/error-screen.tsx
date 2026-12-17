import { Link } from '@tanstack/react-router'
import { House, RotateCcw, TriangleAlert } from 'lucide-react'

import { StatusScreen } from '@/components/app-status/status-screen'
import { Button } from '@/components/ui/button'

/** Unexpected failure while rendering or loading a route. Technical details only in dev. */
export function ErrorScreen({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const details = error instanceof Error ? error.message : String(error)

  return (
    <StatusScreen
      role="alert"
      icon={<TriangleAlert aria-hidden />}
      eyebrow="Algo deu errado"
      title="Não conseguimos abrir esta página"
      description="Aconteceu um erro inesperado. Tente novamente ou volte para o início."
    >
      {import.meta.env.DEV && details && (
        <pre className="w-full overflow-x-auto rounded-lg border bg-card/80 p-3 text-left text-xs text-destructive">
          {details}
        </pre>
      )}
      <div className="flex flex-wrap justify-center gap-2">
        <Button
          onClick={onRetry}
          className="cursor-pointer bg-brand-gradient bg-clip-border shadow-lg shadow-primary/25"
        >
          <RotateCcw />
          Tentar novamente
        </Button>
        <Button variant="outline" render={<Link to="/" />}>
          <House />
          Ir para o início
        </Button>
      </div>
    </StatusScreen>
  )
}
