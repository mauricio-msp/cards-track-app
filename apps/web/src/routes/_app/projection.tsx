import { createFileRoute } from '@tanstack/react-router'

import { QueryBoundary } from '@/components/query-boundary'
import { Skeleton } from '@/components/ui/skeleton'
import { ProjectionPage } from '@/features/projection/components/projection-page'

export const Route = createFileRoute('/_app/projection')({
  loader: () => ({ crumbs: ['Projeção'] }),
  head: () => ({
    meta: [{ title: 'Projeção mensal' }],
  }),
  component: RouteComponent,
})

function ProjectionSkeleton() {
  return (
    <div
      className="flex flex-col gap-4 p-4 pt-0"
      role="status"
      aria-busy="true"
      aria-label="Carregando"
    >
      <Skeleton className="h-8 w-56" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {(['a', 'b', 'c', 'd'] as const).map(key => (
          <Skeleton key={key} className="h-24 w-full rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-80 w-full rounded-xl" />
    </div>
  )
}

function RouteComponent() {
  return (
    <QueryBoundary title="Projeção mensal" fallback={<ProjectionSkeleton />}>
      <ProjectionPage />
    </QueryBoundary>
  )
}
