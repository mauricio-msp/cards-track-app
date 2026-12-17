import { createFileRoute } from '@tanstack/react-router'

import { FixedExpenseDetailPage } from '@/features/fixed-expenses/components/fixed-expense-detail-page'
import {
  FixedExpenseDetailSkeleton,
  FixedExpensesBoundary,
} from '@/features/fixed-expenses/components/fixed-expenses-boundary'

export const Route = createFileRoute('/_app/fixed-expenses/$id')({
  // A string crumb links to this route's own path: the parent crumb needs its explicit target
  loader: () => ({
    crumbs: [{ label: 'Despesas fixas', to: '/fixed-expenses' }, 'Cronograma'],
  }),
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
