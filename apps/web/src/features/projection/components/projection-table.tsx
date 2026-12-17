import { AlertTriangle, ChevronRight } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { HiddenValue } from '@/components/ui/hidden-value'
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { formatIsoDate } from '@/features/fixed-expenses/lib/schedule'
import { SignedAmount } from '@/features/projection/components/projection-summary'
import type { ScenarioMonth } from '@/features/projection/lib/scenario'
import { MONTHS } from '@/helpers/months'
import { cn, formatPrice } from '@/lib/utils'

const Money = ({ cents }: { cents: number }) => (
  <HiddenValue placeholder="****">{formatPrice(cents / 100)}</HiddenValue>
)

/** Month-by-month cash flow; each row opens the dated timeline of the month. */
export function ProjectionTable({
  months,
  onSelect,
}: {
  months: ScenarioMonth[]
  onSelect: (index: number) => void
}) {
  const now = new Date()

  return (
    <div className="rounded-xl border [&_td:first-child]:pl-4 [&_td:last-child]:pr-4 [&_th:first-child]:pl-4 [&_th:last-child]:pr-4">
      <Table>
        <TableCaption className="sr-only">
          Fluxo de caixa mensal: saldo no início do mês, entradas, saídas, sobra ou falta, saldo no
          fim do mês e o menor saldo atingido no mês.
        </TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead>Mês</TableHead>
            <TableHead className="text-right">Saldo inicial</TableHead>
            <TableHead className="text-right">Entradas</TableHead>
            <TableHead className="text-right">Saídas</TableHead>
            <TableHead className="text-right">Sobra / Falta</TableHead>
            <TableHead className="text-right">Saldo final</TableHead>
            <TableHead className="text-right">Menor saldo</TableHead>
            <TableHead className="w-8">
              <span className="sr-only">Detalhes</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {months.map((m, index) => {
            const isCurrent = m.month === now.getMonth() && m.year === now.getFullYear()
            const label = `${MONTHS[m.month]}/${m.year}`
            const short = m.lowestBalance < 0
            return (
              <TableRow
                key={`${m.year}-${m.month}`}
                className={cn('cursor-pointer', isCurrent && 'bg-primary/5')}
                aria-current={isCurrent ? 'date' : undefined}
                onClick={() => onSelect(index)}
              >
                <TableCell>
                  <Button
                    variant="link"
                    className="h-auto gap-2 p-0 font-medium text-foreground"
                    onClick={event => {
                      event.stopPropagation()
                      onSelect(index)
                    }}
                    aria-label={`Ver entradas e saídas de ${label}`}
                  >
                    {label}
                    {m.hasEstimated && (
                      <Badge variant="outline" className="border-dashed text-[10px] px-1.5">
                        Estimado
                      </Badge>
                    )}
                  </Button>
                </TableCell>
                <TableCell className="text-right tabular-nums text-muted-foreground">
                  <Money cents={m.openingBalance} />
                </TableCell>
                <TableCell className="text-right tabular-nums text-green-700 dark:text-green-400">
                  <Money cents={m.receiptsTotal} />
                  {m.extrasTotal > 0 && (
                    <span className="block text-[11px] text-muted-foreground">
                      inclui <Money cents={m.extrasTotal} /> extra
                    </span>
                  )}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  <Money cents={m.billsTotal} />
                </TableCell>
                <TableCell className="text-right font-semibold">
                  <span className="sr-only">{m.result >= 0 ? 'Sobra' : 'Falta'}: </span>
                  <SignedAmount cents={m.result} />
                </TableCell>
                <TableCell className="text-right">
                  <SignedAmount cents={m.closingBalance} className="text-sm" />
                </TableCell>
                <TableCell className="text-right">
                  {short ? (
                    <span className="inline-flex flex-col items-end text-destructive">
                      <span className="flex items-center gap-1 text-sm font-medium tabular-nums">
                        <AlertTriangle className="size-3" aria-hidden="true" />
                        <SignedAmount cents={m.lowestBalance} />
                      </span>
                      {m.lowestBalanceDate && (
                        <span className="text-[11px]">
                          falta em {formatIsoDate(m.lowestBalanceDate).slice(0, 5)}
                        </span>
                      )}
                    </span>
                  ) : (
                    <span className="text-sm text-muted-foreground tabular-nums">
                      <Money cents={m.lowestBalance} />
                    </span>
                  )}
                </TableCell>
                <TableCell>
                  <ChevronRight className="size-4 text-muted-foreground" aria-hidden="true" />
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </div>
  )
}
