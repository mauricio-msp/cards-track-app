import { QueryErrorResetBoundary } from '@tanstack/react-query'
import { useParams } from '@tanstack/react-router'
import { BadgeDollarSign, CreditCard, Landmark, PlusCircle, User } from 'lucide-react'
import { Suspense } from 'react'
import { ErrorBoundary } from 'react-error-boundary'

import { CardRail } from '@/components/card-rail'
import { Button } from '@/components/ui/button'
import { Details } from '@/features/credit-card/components/details'
import { CardError } from '@/features/credit-card/components/error/card-error'
import { CreatePurchaseForm } from '@/features/credit-card/components/forms'
import {
  PurchasesFilter,
  PurchasesList,
  PurchasesMembersList,
} from '@/features/credit-card/components/purchases'
import {
  PurchasesListSkeleton,
  PurchasesMembersListSkeleton,
} from '@/features/credit-card/components/purchases/skeleton'
import { DetailsSkeleton, TotalAmountSkeleton } from '@/features/credit-card/components/skeleton'
import { TotalAmount } from '@/features/credit-card/components/total-amount'

export function Overview() {
  const { id } = useParams({ from: '/_app/credit-card/$id' })

  return (
    <div className="flex flex-1 flex-col gap-4 p-4 pt-0">
      <div className="flex items-center justify-end gap-2">
        <PurchasesFilter />
      </div>

      <CardRail>
        <div className="flex gap-4 pb-3 after:block after:w-px after:shrink-0 after:content-[''] lg:grid lg:grid-cols-4 lg:pb-0 lg:after:hidden">
          {/* Mobile carousel: slides sized to the screen so their content wraps (BUG-03).
              Both cards stretch to the same height; the detail card anchors its limit +
              footer block to the bottom so the extra space never opens a gap (BUG-01) */}
          <div className="w-[calc(100vw-3rem)] max-w-md shrink-0 snap-start *:h-full lg:col-span-3 lg:w-auto lg:max-w-none">
            <QueryErrorResetBoundary>
              {({ reset }) => (
                <ErrorBoundary
                  onReset={reset}
                  fallbackRender={props => (
                    <CardError
                      title="Detalhes do Cartão"
                      icon={Landmark}
                      className="col-span-1 lg:col-span-2 xl:col-span-3"
                      {...props}
                    />
                  )}
                >
                  <Suspense fallback={<DetailsSkeleton />}>
                    <Details cardId={id} />
                  </Suspense>
                </ErrorBoundary>
              )}
            </QueryErrorResetBoundary>
          </div>
          <div className="w-[calc(100vw-3rem)] max-w-md shrink-0 snap-start *:h-full lg:col-span-1 lg:w-auto lg:max-w-none">
            <QueryErrorResetBoundary>
              {({ reset }) => (
                <ErrorBoundary
                  onReset={reset}
                  fallbackRender={props => (
                    <CardError
                      title="Total da Fatura"
                      icon={BadgeDollarSign}
                      className="col-span-1 lg:col-span-2 xl:col-span-1"
                      {...props}
                    />
                  )}
                >
                  <Suspense fallback={<TotalAmountSkeleton />}>
                    <TotalAmount cardId={id} />
                  </Suspense>
                </ErrorBoundary>
              )}
            </QueryErrorResetBoundary>
          </div>
        </div>
      </CardRail>

      <CreatePurchaseForm>
        <Button variant="outline" className="my-3 cursor-pointer md:self-start">
          <PlusCircle />
          Adicionar despesa
        </Button>
      </CreatePurchaseForm>

      <div className="grid flex-1 auto-rows-min grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-4">
        <QueryErrorResetBoundary>
          {({ reset }) => (
            <ErrorBoundary
              onReset={reset}
              fallbackRender={props => (
                <CardError
                  title="Despesas do Cartão"
                  icon={CreditCard}
                  className="col-span-1 sm:border lg:col-span-2 xl:col-span-3"
                  {...props}
                />
              )}
            >
              <Suspense fallback={<PurchasesListSkeleton />}>
                <PurchasesList cardId={id} />
              </Suspense>
            </ErrorBoundary>
          )}
        </QueryErrorResetBoundary>

        <QueryErrorResetBoundary>
          {({ reset }) => (
            <ErrorBoundary
              onReset={reset}
              fallbackRender={props => (
                <CardError title="Total por Pessoa" icon={User} {...props} />
              )}
            >
              <Suspense fallback={<PurchasesMembersListSkeleton />}>
                <PurchasesMembersList cardId={id} />
              </Suspense>
            </ErrorBoundary>
          )}
        </QueryErrorResetBoundary>
      </div>
    </div>
  )
}
