import { createFileRoute } from '@tanstack/react-router'

import { FixedExpenseDetailPage } from '@/features/fixed-expenses/components/fixed-expense-detail-page'
import {
  FixedExpenseDetailSkeleton,
  FixedExpensesBoundary,
} from '@/features/fixed-expenses/components/fixed-expenses-boundary'

export const Route = createFileRoute('/_app/fixed-expenses/$id')({
  loader: () => ({ crumbs: ['Despesas fixas', 'Cronograma'] }),
  head: () => ({
    meta: [{ title: 'Despesa fixa' }],
  }),
  component: RouteComponent,
})

function RouteComponent() {
  const { id } = Route.useParams()

  return (
    <FixedExpensesBoundary title="Despesa fixa" fallback={<FixedExpenseDetailSkeleton />}>
      <FixedExpenseDetailPage id={id} />
    </FixedExpensesBoundary>
  )
}
