import { createFileRoute } from '@tanstack/react-router'

import {
  FixedExpensesBoundary,
  FixedExpensesListSkeleton,
} from '@/features/fixed-expenses/components/fixed-expenses-boundary'
import { FixedExpensesPage } from '@/features/fixed-expenses/components/fixed-expenses-page'

export const Route = createFileRoute('/_app/fixed-expenses/')({
  loader: () => ({ crumbs: ['Despesas fixas'] }),
  head: () => ({
    meta: [{ title: 'Despesas fixas' }],
  }),
  component: RouteComponent,
})

function RouteComponent() {
  return (
    <FixedExpensesBoundary title="Despesas fixas" fallback={<FixedExpensesListSkeleton />}>
      <FixedExpensesPage />
    </FixedExpensesBoundary>
  )
}
