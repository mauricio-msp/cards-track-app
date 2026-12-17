import { QueryErrorResetBoundary } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { CreditCard, TrendingDown, TrendingUp, Wallet } from 'lucide-react'
import { Suspense } from 'react'
import { ErrorBoundary } from 'react-error-boundary'

import { CardRail } from '@/components/card-rail'
import { NAV_ITEMS } from '@/components/navigates/nav-items'
import { PageHeader } from '@/components/page-header'
import {
  DashboardCardError,
  DashboardCardSkeleton,
  MonthHighestPurchasesAmountCard,
  MonthLowestPurchasesAmountCard,
  MonthTotalPurchasesAmountCard,
  PurchasesTrendChart,
  PurchasesTrendChartSkeleton,
  TotalPurchasesAmountCard,
} from '@/features/dashboard'
import { PurchasesTrendChartError } from '@/features/dashboard/components/chart/error'

export const Route = createFileRoute('/_app/dashboard')({
  loader: () => ({ crumbs: [NAV_ITEMS.dashboard.name] }),
  head: () => ({
    meta: [
      {
        title: 'Painel',
      },
    ],
  }),
  component: RouteComponent,
})

interface GridCardProps {
  title: string
  icon: React.ElementType
  Component: React.ComponentType
}

function GridCardWrapper({ title, icon, Component }: GridCardProps) {
  return (
    <QueryErrorResetBoundary>
      {({ reset }) => (
        <ErrorBoundary
          onReset={reset}
          fallbackRender={props => <DashboardCardError title={title} icon={icon} {...props} />}
        >
          <Suspense fallback={<DashboardCardSkeleton />}>
            <Component />
          </Suspense>
        </ErrorBoundary>
      )}
    </QueryErrorResetBoundary>
  )
}

function RouteComponent() {
  return (
    <div className="flex flex-1 flex-col gap-4 p-4 pt-0">
      <PageHeader>
        <PageHeader.Icon icon={NAV_ITEMS.dashboard.icon} />
        <PageHeader.Title>{NAV_ITEMS.dashboard.name}</PageHeader.Title>
        <PageHeader.Description>Visão geral das suas dívidas e tendências.</PageHeader.Description>
      </PageHeader>

      <CardRail>
        <div className="flex gap-4 pb-3 after:block after:w-px after:shrink-0 after:content-[''] lg:grid lg:grid-cols-4 lg:pb-0 lg:after:hidden">
          <div className="min-w-72 snap-start *:h-full">
            <GridCardWrapper
              title="Dívida Total"
              icon={Wallet}
              Component={TotalPurchasesAmountCard}
            />
          </div>
          <div className="min-w-72 snap-start *:h-full">
            <GridCardWrapper
              title="Dívida Total (mês)"
              icon={CreditCard}
              Component={MonthTotalPurchasesAmountCard}
            />
          </div>
          <div className="min-w-72 snap-start *:h-full">
            <GridCardWrapper
              icon={TrendingDown}
              title="Menor Dívida (mês)"
              Component={MonthLowestPurchasesAmountCard}
            />
          </div>
          <div className="min-w-72 snap-start *:h-full">
            <GridCardWrapper
              icon={TrendingUp}
              title="Maior Dívida (mês)"
              Component={MonthHighestPurchasesAmountCard}
            />
          </div>
        </div>
      </CardRail>

      <QueryErrorResetBoundary>
        {({ reset }) => (
          <ErrorBoundary
            onReset={reset}
            fallbackRender={props => <PurchasesTrendChartError {...props} />}
          >
            <Suspense fallback={<PurchasesTrendChartSkeleton />}>
              <PurchasesTrendChart />
            </Suspense>
          </ErrorBoundary>
        )}
      </QueryErrorResetBoundary>
    </div>
  )
}
