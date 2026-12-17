import { AlertCircle } from 'lucide-react'

import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import type { FixedExpenseInstallment } from '@/features/fixed-expenses/api/schemas'
import { EstimatedBadge } from '@/features/fixed-expenses/components/estimated-badge'
import { InstallmentAmountCell } from '@/features/fixed-expenses/components/installment-amount-cell'
import { InstallmentPaidSwitch } from '@/features/fixed-expenses/components/installment-paid-switch'
import { formatIsoDate, isOverdue } from '@/features/fixed-expenses/lib/schedule'
import { MONTHS } from '@/helpers/months'
import { cn } from '@/lib/utils'

function monthLabel(isoDate: string) {
  const [year, month] = isoDate.split('-').map(Number)
  return `${MONTHS[month - 1].slice(0, 3)}/${String(year).slice(2)}`
}

export function FixedExpenseSchedule({
  fixedExpenseId,
  installments,
  recurring = false,
}: {
  fixedExpenseId: string
  installments: FixedExpenseInstallment[]
  /** Recurring bills have no total: the first column shows the month instead of n/N */
  recurring?: boolean
}) {
  const nextPendingNumber = installments.find(i => !i.paidAt)?.number

  return (
    <div className="rounded-xl border [&_td:first-child]:pl-4 [&_td:last-child]:pr-4 [&_th:first-child]:pl-4 [&_th:last-child]:pr-4">
      <Table>
        <TableCaption className="sr-only">
          Cronograma de parcelas. Edite o valor quando o boleto chegar; parcelas estimadas usam o
          último valor conhecido.
        </TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead className="w-16">{recurring ? 'Mês' : 'Nº'}</TableHead>
            <TableHead>Vencimento</TableHead>
            <TableHead className="text-right">Valor</TableHead>
            <TableHead className="w-36">Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {installments.map(installment => {
            const overdue = !installment.paidAt && isOverdue(installment.dueDate)
            const isNext = installment.number === nextPendingNumber

            return (
              <TableRow
                key={installment.number}
                className={cn(isNext && 'bg-primary/5')}
                aria-current={isNext ? 'true' : undefined}
              >
                <TableCell className="tabular-nums text-muted-foreground">
                  {recurring
                    ? monthLabel(installment.dueDate)
                    : `${installment.number}/${installments.length}`}
                </TableCell>
                <TableCell>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="tabular-nums">{formatIsoDate(installment.dueDate)}</span>
                    {overdue && (
                      <span className="flex items-center gap-1 text-xs text-destructive">
                        <AlertCircle className="size-3" aria-hidden="true" />
                        Vencida
                      </span>
                    )}
                    {isNext && !overdue && (
                      <span className="text-xs text-primary font-medium">Próxima</span>
                    )}
                  </div>
                </TableCell>
                <TableCell>
                  <div className="flex items-center justify-end gap-2">
                    {installment.isEstimated && <EstimatedBadge />}
                    <InstallmentAmountCell
                      fixedExpenseId={fixedExpenseId}
                      number={installment.number}
                      amount={installment.amount}
                    />
                  </div>
                </TableCell>
                <TableCell>
                  <InstallmentPaidSwitch
                    fixedExpenseId={fixedExpenseId}
                    number={installment.number}
                    paid={!!installment.paidAt}
                  />
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </div>
  )
}
