import { Link } from '@tanstack/react-router'
import { CalendarClock, ChevronRight } from 'lucide-react'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { HiddenValue } from '@/components/ui/hidden-value'
import { Progress } from '@/components/ui/progress'
import type { FixedExpenseSummary } from '@/features/fixed-expenses/api/schemas'
import { EstimatedBadge } from '@/features/fixed-expenses/components/estimated-badge'
import { ExpenseTypeBadge } from '@/features/fixed-expenses/components/expense-type-badge'
import { formatIsoDate } from '@/features/fixed-expenses/lib/schedule'
import { formatPrice } from '@/lib/utils'

export function FixedExpenseSummaryCard({ expense }: { expense: FixedExpenseSummary }) {
  const recurring = expense.kind === 'recurring'
  const progress = expense.installmentsCount
    ? Math.round((expense.paidCount / expense.installmentsCount) * 100)
    : 0
  const next = expense.nextInstallment

  return (
    <Link
      to="/fixed-expenses/$id"
      params={{ id: expense.id }}
      className="rounded-xl focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      aria-label={`Abrir cronograma de ${expense.name}`}
    >
      <Card className="h-full transition-colors hover:border-primary/50">
        <CardHeader>
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <CardTitle className="truncate">{expense.name}</CardTitle>
              <CardDescription>
                {expense.memberName} ·{' '}
                {expense.variableAmount
                  ? `vence por volta do dia ${expense.dueDay}`
                  : `vence todo dia ${expense.dueDay}`}
                {expense.endedOn && ` · encerrada em ${formatIsoDate(expense.endedOn)}`}
              </CardDescription>
              <ExpenseTypeBadge kind={expense.kind} variableAmount={expense.variableAmount} />
            </div>
            <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          </div>
        </CardHeader>

        <CardContent className="flex flex-col gap-4">
          {!recurring && (
            <div className="flex flex-col gap-1.5">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Parcelas pagas</span>
                <span className="font-medium tabular-nums">
                  {expense.paidCount}/{expense.installmentsCount}
                </span>
              </div>
              <Progress value={progress} aria-label={`${progress}% das parcelas pagas`} />
            </div>
          )}

          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <dt className="text-muted-foreground">Total pago</dt>
              <dd className="font-semibold tabular-nums">
                <HiddenValue placeholder="****">
                  {formatPrice(expense.paidAmount / 100)}
                </HiddenValue>
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">
                {/* Recurring: the api sums only the next 12 unpaid bills (RECURRING_SUMMARY_BILLS) */}
                {recurring ? 'Próximas 12 contas' : 'Saldo restante'}
                {expense.hasEstimatedRemaining && ' (estimado)'}
              </dt>
              <dd className="font-semibold tabular-nums">
                <HiddenValue placeholder="****">
                  {formatPrice(expense.remainingAmount / 100)}
                </HiddenValue>
              </dd>
            </div>
          </dl>

          {next ? (
            <div className="flex items-center justify-between gap-2 rounded-lg border bg-muted/40 px-3 py-2 text-sm">
              <span className="flex items-center gap-2">
                <CalendarClock className="size-4 text-primary" aria-hidden="true" />
                Próxima: {formatIsoDate(next.dueDate)}
              </span>
              <span className="flex items-center gap-2">
                {next.isEstimated && <EstimatedBadge />}
                <span className="font-semibold tabular-nums">
                  <HiddenValue placeholder="****">{formatPrice(next.amount / 100)}</HiddenValue>
                </span>
              </span>
            </div>
          ) : (
            <p className="rounded-lg border bg-muted/40 px-3 py-2 text-sm">
              Todas as parcelas pagas 🎉
            </p>
          )}
        </CardContent>
      </Card>
    </Link>
  )
}
