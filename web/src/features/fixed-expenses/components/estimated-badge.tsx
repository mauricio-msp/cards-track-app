import { Badge } from '@/components/ui/badge'

/** Marks an installment whose amount is a projection of the last known value. */
export function EstimatedBadge() {
  return (
    <Badge
      variant="outline"
      className="gap-1 border-dashed text-amber-700 dark:text-amber-400 border-amber-500"
    >
      Estimado
    </Badge>
  )
}
