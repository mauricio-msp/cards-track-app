import { Badge } from '@/components/ui/badge'
import type { FixedExpenseKind } from '@/features/fixed-expenses/api/schemas'
import { EXPENSE_TYPE_LABEL, toExpenseType } from '@/features/fixed-expenses/lib/expense-type'

/** Names the expense type (installment, fixed or variable recurring) in text, not only color. */
export function ExpenseTypeBadge({
  kind,
  variableAmount,
}: {
  kind: FixedExpenseKind
  variableAmount: boolean
}) {
  return (
    <Badge variant="outline" className="shrink-0">
      {EXPENSE_TYPE_LABEL[toExpenseType({ kind, variableAmount })]}
    </Badge>
  )
}
