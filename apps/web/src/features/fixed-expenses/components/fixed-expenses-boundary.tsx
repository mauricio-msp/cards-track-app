import { Skeleton } from '@/components/ui/skeleton'

export { QueryBoundary as FixedExpensesBoundary } from '@/components/query-boundary'

export function FixedExpensesListSkeleton() {
  return (
    <div
      className="flex flex-col gap-4 p-4 pt-0"
      role="status"
      aria-busy="true"
      aria-label="Carregando"
    >
      <div className="flex items-center justify-between">
        <Skeleton className="h-7 w-40" />
        <Skeleton className="h-9 w-32" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {(['a', 'b', 'c'] as const).map(key => (
          <Skeleton key={key} className="h-56 w-full rounded-xl" />
        ))}
      </div>
    </div>
  )
}

export function FixedExpenseDetailSkeleton() {
  return (
    <div
      className="flex flex-col gap-4 p-4 pt-0"
      role="status"
      aria-busy="true"
      aria-label="Carregando"
    >
      <Skeleton className="h-28 w-full rounded-xl" />
      <div className="flex flex-col gap-2">
        {(['r1', 'r2', 'r3', 'r4', 'r5', 'r6'] as const).map(key => (
          <Skeleton key={key} className="h-10 w-full" />
        ))}
      </div>
    </div>
  )
}
