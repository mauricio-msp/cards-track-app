import { QueryErrorResetBoundary } from '@tanstack/react-query'
import { useParams } from '@tanstack/react-router'
import { BanknoteArrowDown, BookOpenCheck, User } from 'lucide-react'
import { Suspense } from 'react'
import { ErrorBoundary } from 'react-error-boundary'

import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { PublicPurchasesFilter } from '@/features/credit-card/components/purchases/public-purchases-filter'
import { MemberError } from '@/features/member/components/error'
import { PublicDetails } from '@/features/member/components/public-details'
import { PublicPurchasesByCard } from '@/features/member/components/purchases-by-card'
import { DetailsSkeleton, PurchasesByCardSkeleton } from '@/features/member/components/skeleton'

export function MemberPublicOverview() {
  const { id } = useParams({ from: '/members/$id/public' })

  return (
    <div className="flex h-svh flex-col overflow-hidden">
      <header className="flex h-16 shrink-0 items-center justify-between border-b px-4">
        <div className="flex items-center gap-3">
          <span className="font-semibold">acerto.app</span>
          <Separator orientation="vertical" className="h-4!" />
          <Badge variant="secondary">
            <BookOpenCheck />
            Visualização pública
          </Badge>
        </div>
        <PublicPurchasesFilter />
      </header>

      <div className="flex min-w-0 flex-1 flex-col gap-4 overflow-hidden p-4">
        <div className="shrink-0">
          <QueryErrorResetBoundary>
            {({ reset }) => (
              <ErrorBoundary
                onReset={reset}
                fallbackRender={props => (
                  <MemberError title="Detalhes do Membro" icon={User} {...props} />
                )}
              >
                <Suspense fallback={<DetailsSkeleton />}>
                  <PublicDetails memberId={id} />
                </Suspense>
              </ErrorBoundary>
            )}
          </QueryErrorResetBoundary>
        </div>

        <Separator className="shrink-0" />

        <div className="flex min-h-0 flex-1 flex-col">
          <QueryErrorResetBoundary>
            {({ reset }) => (
              <ErrorBoundary
                onReset={reset}
                fallbackRender={props => (
                  <MemberError title="Dívidas por Cartão" icon={BanknoteArrowDown} {...props} />
                )}
              >
                <Suspense fallback={<PurchasesByCardSkeleton />}>
                  <PublicPurchasesByCard memberId={id} />
                </Suspense>
              </ErrorBoundary>
            )}
          </QueryErrorResetBoundary>
        </div>
      </div>
    </div>
  )
}
