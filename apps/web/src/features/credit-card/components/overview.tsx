import { QueryErrorResetBoundary } from '@tanstack/react-query'
import { useParams } from '@tanstack/react-router'
import { BadgeDollarSign, CreditCard, Landmark, PlusCircle, User } from 'lucide-react'
import { Suspense } from 'react'
import { ErrorBoundary } from 'react-error-boundary'

import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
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

      <ScrollArea
        className="-mx-4 sm:mx-0"
        viewportClassName="px-4 scroll-px-4 lg:px-0 lg:scroll-px-0 snap-x snap-mandatory lg:snap-none"
      >
        <div className="flex lg:grid lg:grid-cols-4 gap-4 pb-3 lg:pb-0">
          {/* Mobile carousel: slides sized to the screen so their content wraps (BUG-03);
              the detail card keeps its natural height instead of stretching to its
              neighbour and opening an empty gap (BUG-01) */}
          <div className="w-[calc(100vw-3rem)] max-w-md shrink-0 snap-start lg:w-auto lg:max-w-none lg:col-span-3 lg:self-start">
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
          <div className="w-[calc(100vw-3rem)] max-w-md shrink-0 snap-start lg:w-auto lg:max-w-none lg:col-span-1 *:h-full">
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
      </ScrollArea>

      <CreatePurchaseForm>
        <Button variant="outline" className="md:self-start my-3 cursor-pointer">
          <PlusCircle />
          Adicionar despesa
        </Button>
      </CreatePurchaseForm>

      <div className="flex-1 grid auto-rows-min gap-4 grid-cols-1 lg:grid-cols-2 xl:grid-cols-4">
        <QueryErrorResetBoundary>
          {({ reset }) => (
            <ErrorBoundary
              onReset={reset}
              fallbackRender={props => (
                <CardError
                  title="Despesas do Cartão"
                  icon={CreditCard}
                  className="col-span-1 lg:col-span-2 xl:col-span-3 sm:border"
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
