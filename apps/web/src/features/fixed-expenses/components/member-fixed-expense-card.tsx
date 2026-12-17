import { Link } from '@tanstack/react-router'
import { CalendarClock, ExternalLink, ReceiptText } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card'
import { HiddenValue } from '@/components/ui/hidden-value'
import type { MemberFixedExpenseItem } from '@/features/fixed-expenses/api/schemas'
import { EstimatedBadge } from '@/features/fixed-expenses/components/estimated-badge'
import { InstallmentPaidSwitch } from '@/features/fixed-expenses/components/installment-paid-switch'
import { formatIsoDate } from '@/features/fixed-expenses/lib/schedule'
import { formatPrice } from '@/lib/utils'

/** One card per fixed expense with its installment due in the selected month (RF-16..RF-18). */
export function MemberFixedExpenseCard({ item }: { item: MemberFixedExpenseItem }) {
  const { installment } = item
  const paid = !!installment.paidAt

  return (
    <Card className="w-xs md:w-md shrink-0 flex flex-col h-full gap-0 snap-start">
      <CardHeader className="flex items-center gap-2 shrink-0 border-b justify-between">
        <div className="flex items-center gap-2 min-w-0">
          <ReceiptText className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span className="font-medium truncate">{item.name}</span>
          <Badge variant="outline" className="shrink-0">
            Despesa fixa
          </Badge>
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

      <CardContent className="flex-1 min-h-0 px-4 py-4">
        <div className="py-4 px-2 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 dark:bg-background bg-muted rounded-xl border border-accent">
          <p className="text-sm text-primary">
            {item.kind === 'recurring'
              ? 'Conta mensal'
              : `Parcela ${installment.number}/${item.installmentsCount}`}
          </p>
          <div className="flex items-center justify-end">
            {installment.isEstimated && <EstimatedBadge />}
          </div>
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            <CalendarClock className="size-3" aria-hidden="true" />
            Vence {formatIsoDate(installment.dueDate)}
          </span>
          <div className="justify-self-end">
            <InstallmentPaidSwitch
              fixedExpenseId={item.fixedExpenseId}
              number={installment.number}
              paid={paid}
              label={`Parcela ${installment.number} de ${item.name} paga`}
            />
          </div>
        </div>
      </CardContent>

      <CardFooter className="border-t gap-4 justify-between shrink-0">
        <div className="flex flex-col">
          <span className="text-sm">Parcela do mês</span>
          <span className="text-xs text-muted-foreground">Fora do cartão</span>
        </div>
        <HiddenValue className="w-24 h-7 dark:bg-muted-foreground/20">
          <span className="text-lg text-destructive font-semibold">
            {formatPrice(installment.amount / 100)}
          </span>
        </HiddenValue>
      </CardFooter>
    </Card>
  )
}
