import { QueryErrorResetBoundary } from '@tanstack/react-query'
import { AlertTriangle, RotateCcw } from 'lucide-react'
import { type ReactNode, Suspense } from 'react'
import { ErrorBoundary } from 'react-error-boundary'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

/** Suspense + query-aware error boundary for a screen-level suspense query. */
export function QueryBoundary({
  title,
  fallback,
  children,
}: {
  title: string
  fallback: ReactNode
  children: ReactNode
}) {
  return (
    <QueryErrorResetBoundary>
      {({ reset }) => (
        <ErrorBoundary
          onReset={reset}
          fallbackRender={({ resetErrorBoundary }) => (
            // Same page gutter as the screens it replaces, so the card never touches the layout edges
            <div className="p-4 pt-0">
              <Card role="alert">
                <CardHeader>
                  <CardTitle>{title}</CardTitle>
                </CardHeader>
                <CardContent className="flex flex-col items-start gap-2">
                  <div className="flex items-center gap-2 text-destructive">
                    <AlertTriangle className="size-4" aria-hidden="true" />
                    <span className="text-sm font-medium">Erro ao carregar dados</span>
                  </div>
                  <Button size="sm" variant="outline" onClick={resetErrorBoundary}>
                    <RotateCcw />
                    Tentar novamente
                  </Button>
                </CardContent>
              </Card>
            </div>
          )}
        >
          <Suspense fallback={fallback}>{children}</Suspense>
        </ErrorBoundary>
      )}
    </QueryErrorResetBoundary>
  )
}
