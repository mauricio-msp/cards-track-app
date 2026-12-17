import { Link } from '@tanstack/react-router'
import { CalendarClock, ExternalLink, ReceiptText } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card'
import { HiddenValue } from '@/components/ui/hidden-value'
import type { MemberFixedExpenseItem } from '@/features/fixed-expenses/api/schemas'
import { EstimatedBadge } from '@/features/fixed-expenses/components/estimated-badge'
import { ExpenseTypeBadge } from '@/features/fixed-expenses/components/expense-type-badge'
import { InstallmentPaidSwitch } from '@/features/fixed-expenses/components/installment-paid-switch'
import { formatIsoDate } from '@/features/fixed-expenses/lib/schedule'
import { formatPrice } from '@/lib/utils'

/** One card per fixed expense with its installment due in the selected month (RF-16..RF-18). */
export function MemberFixedExpenseCard({ item }: { item: MemberFixedExpenseItem }) {
  const { installment } = item
  const paid = !!installment.paidAt
  const recurring = item.kind === 'recurring'
  // Recurring bills have no installments: they are the month's bill ("conta")
  const subject = recurring
    ? `Conta de ${item.name}`
    : `Parcela ${installment.number} de ${item.name}`

  return (
    <Card className="flex h-full w-xs shrink-0 snap-start flex-col gap-0 md:w-md">
      <CardHeader className="flex shrink-0 items-center justify-between gap-2 border-b">
        <div className="flex min-w-0 items-center gap-2">
          <ReceiptText className="size-4 shrink-0 text-primary" aria-hidden="true" />
          <span className="truncate font-medium">{item.name}</span>
          <ExpenseTypeBadge kind={item.kind} variableAmount={item.variableAmount} />
        </div>
        <Button
          variant="ghost"
          size="icon-xs"
          className="shrink-0 text-muted-foreground hover:text-foreground"
          render={
            <Link
              to="/fixed-expenses/$id"
              params={{ id: item.fixedExpenseId }}
              aria-label={`Abrir cronograma de ${item.name}`}
            />
          }
          nativeButton={false}
        >
          <ExternalLink />
        </Button>
      </CardHeader>

      <CardContent className="min-h-0 flex-1 px-4 py-4">
        <div className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 rounded-xl border border-accent bg-muted px-2 py-4 dark:bg-background">
          <p className="text-sm text-primary">
            {recurring ? 'Conta mensal' : `Parcela ${installment.number}/${item.installmentsCount}`}
          </p>
          <div className="flex items-center justify-end">
            {installment.isEstimated && <EstimatedBadge />}
          </div>
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            <CalendarClock className="size-3" aria-hidden="true" />
            {item.variableAmount && installment.isEstimated ? 'Previsto para' : 'Vence'}{' '}
            {formatIsoDate(installment.dueDate)}
          </span>
          <div className="justify-self-end">
            <InstallmentPaidSwitch
              fixedExpenseId={item.fixedExpenseId}
              number={installment.number}
              paid={paid}
              subject={subject}
              estimated={
                item.variableAmount && installment.isEstimated
                  ? { name: item.name, dueDate: installment.dueDate, amount: installment.amount }
                  : undefined
              }
            />
          </div>
        </div>
      </CardContent>

      <CardFooter className="shrink-0 justify-between gap-4 border-t">
        <div className="flex flex-col">
          <span className="text-sm">{recurring ? 'Conta do mês' : 'Parcela do mês'}</span>
          <span className="text-xs text-muted-foreground">Fora do cartão</span>
        </div>
        <HiddenValue className="h-7 w-24 dark:bg-muted-foreground/20">
          <span className="text-lg font-semibold text-destructive">
            {formatPrice(installment.amount / 100)}
          </span>
        </HiddenValue>
      </CardFooter>
    </Card>
  )
}
