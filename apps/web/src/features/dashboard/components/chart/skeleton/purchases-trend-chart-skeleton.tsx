import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'

export function PurchasesTrendChartSkeleton() {
  return (
    <Card className="flex-1">
      <CardHeader className="flex items-center justify-between">
        <div className="space-y-2">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-4 w-56" />
        </div>

        <Skeleton className="h-9 w-32 rounded-md" />
      </CardHeader>

      <CardContent className="h-full">
        <div className="flex aspect-auto size-full items-center justify-center rounded-lg border border-dashed border-muted">
          <div className="h-full w-full space-y-4 p-6">
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-11/12" />
            <Skeleton className="h-3 w-10/12" />
            <Skeleton className="h-3 w-9/12" />

            <div className="flex justify-between pt-6">
              <Skeleton className="h-3 w-10" />
              <Skeleton className="h-3 w-10" />
              <Skeleton className="h-3 w-10" />
              <Skeleton className="h-3 w-10" />
              <Skeleton className="h-3 w-10" />
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
