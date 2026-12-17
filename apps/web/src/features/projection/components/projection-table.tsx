import { AlertTriangle, ChevronRight, LifeBuoy, TrendingUp, Vault, Wallet } from 'lucide-react'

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
import type { ReserveRule } from '@/features/projection/api/schemas'
import { SignedAmount } from '@/features/projection/components/projection-summary'
import {
  cashEvents,
  monthNameOf,
  type ScenarioMonth,
  timeline,
} from '@/features/projection/lib/scenario'
import { MONTHS } from '@/helpers/months'
import { cn, formatPrice } from '@/lib/utils'

const Money = ({ cents }: { cents: number }) => (
  <HiddenValue placeholder="****">{formatPrice(cents / 100)}</HiddenValue>
)

const dayMonth = (iso: string) => formatIsoDate(iso).slice(0, 5)

/** Month-by-month cash flow; each row opens the dated timeline of the month. */
export function ProjectionTable({
  months,
  onSelect,
  reserveTrackedFrom,
  reserveRule,
}: {
  months: ScenarioMonth[]
  onSelect: (index: number) => void
  /** Date the informed reserve is known from; null = no reserve informed */
  reserveTrackedFrom: string | null
  reserveRule: ReserveRule
}) {
  const now = new Date()
  // Without an informed reserve (or before its date) there is no balance to show (RF-7, RF-9)
  const tracked = months.some(m => m.reserveClosing !== null)
  // Columns only where they can hold something: surplus sent (RF-13) and yield (needs CDI + reserve)
  const showDeposits = reserveRule.simulated && reserveRule.saveSurplus
  const showYield =
    tracked && reserveRule.cdiAnnualRate !== null && reserveRule.cdiPercentage !== null

  return (
    <div className="rounded-xl border [&_td:first-child]:pl-4 [&_td:last-child]:pr-4 [&_th:first-child]:pl-4 [&_th:last-child]:pr-4">
      <Table>
        <TableCaption className="sr-only">
          Fluxo de caixa mensal: saldo no início do mês, entradas, saídas, sobra ou falta, quanto
          saiu da reserva de emergência para cobrir o que faltou
          {showDeposits
            ? ', quanto sobrou e foi pra reserva no dia do salário, quanto da sobra ficou na conta pra cobrir o mês seguinte'
            : ''}
          {showYield ? ', rendimento da reserva' : ''}
          {tracked ? ', saldo da reserva no fim do mês' : ''} e saldo em conta no fim do mês.
        </TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead>Mês</TableHead>
            <TableHead className="text-right">Saldo inicial</TableHead>
            <TableHead className="text-right">Entradas</TableHead>
            <TableHead className="text-right">Saídas</TableHead>
            <TableHead className="text-right">Sobra / Falta</TableHead>
            <TableHead className="text-right">Da reserva</TableHead>
            {showDeposits && <TableHead className="text-right">Pra reserva</TableHead>}
            {showDeposits && <TableHead className="text-right">Ficou na conta</TableHead>}
            {showYield && <TableHead className="text-right">Rendimento</TableHead>}
            {tracked && <TableHead className="text-right">Reserva</TableHead>}
            <TableHead className="text-right">Saldo final</TableHead>
            <TableHead className="w-8">
              <span className="sr-only">Detalhes</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {months.map((m, index) => {
            const isCurrent = m.month === now.getMonth() && m.year === now.getFullYear()
            const label = `${MONTHS[m.month]}/${m.year}`
            const firstWithdrawal = m.reserveWithdrawals[0]?.date
            // Shortfall the reserve could not cover: the only case the account goes negative
            const hadUncoveredShortfall = m.lowestBalance < 0
            // Same date the summary uses: the first bill the reserve could not cover
            const firstUncovered = hadUncoveredShortfall
              ? cashEvents(timeline(m)).find(e => e.uncovered > 0)?.date
              : undefined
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
                      <Badge variant="outline" className="border-dashed px-1.5 text-[10px]">
                        Estimado
                      </Badge>
                    )}
                  </Button>
                </TableCell>
                <TableCell className="text-right text-muted-foreground tabular-nums">
                  <Money cents={m.openingBalance} />
                </TableCell>
                <TableCell className="text-right text-green-700 tabular-nums dark:text-green-400">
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
                  {m.reserveUsed > 0 ? (
                    <span className="inline-flex flex-col items-end">
                      <span className="flex items-center gap-1 text-sm font-medium text-amber-700 tabular-nums dark:text-amber-400">
                        <LifeBuoy className="size-3" aria-hidden="true" />
                        <Money cents={m.reserveUsed} />
                      </span>
                      {firstWithdrawal && (
                        <span className="text-[11px] text-muted-foreground">
                          em {dayMonth(firstWithdrawal)}
                        </span>
                      )}
                    </span>
                  ) : (
                    <span className="text-sm text-muted-foreground">-</span>
                  )}
                </TableCell>
                {showDeposits && (
                  <TableCell className="text-right">
                    {m.reserveDeposit ? (
                      <span className="inline-flex flex-col items-end">
                        <span className="flex items-center gap-1 text-sm font-medium text-teal-700 tabular-nums dark:text-teal-400">
                          <Vault className="size-3" aria-hidden="true" />
                          <Money cents={m.reserveDeposit.amount} />
                        </span>
                        <span className="text-[11px] text-muted-foreground">
                          em {dayMonth(m.reserveDeposit.date)}
                        </span>
                      </span>
                    ) : (
                      <span className="text-sm text-muted-foreground">-</span>
                    )}
                  </TableCell>
                )}
                {showDeposits && (
                  <TableCell className="text-right">
                    {m.reserveRetained ? (
                      <span className="inline-flex flex-col items-end">
                        <span className="flex items-center gap-1 text-sm font-medium tabular-nums">
                          <Wallet className="size-3 text-muted-foreground" aria-hidden="true" />
                          <Money cents={m.reserveRetained.amount} />
                        </span>
                        {m.reserveRetained.shortfallDate && (
                          <span className="text-[11px] text-muted-foreground">
                            pra {monthNameOf(m.reserveRetained.shortfallDate)}
                          </span>
                        )}
                      </span>
                    ) : (
                      <span className="text-sm text-muted-foreground">-</span>
                    )}
                  </TableCell>
                )}
                {showYield && (
                  <TableCell className="text-right">
                    {m.reserveYield > 0 ? (
                      <span className="inline-flex items-center gap-1 text-sm text-teal-700 tabular-nums dark:text-teal-400">
                        <TrendingUp className="size-3" aria-hidden="true" />
                        <Money cents={m.reserveYield} />
                      </span>
                    ) : (
                      <span className="text-sm text-muted-foreground">-</span>
                    )}
                  </TableCell>
                )}
                {tracked && (
                  <TableCell className="text-right text-sm tabular-nums">
                    {m.reserveClosing === null ? (
                      <span className="text-muted-foreground">-</span>
                    ) : m.reserveClosing === 0 ? (
                      <span className="font-medium text-destructive">
                        <Money cents={0} />
                        <span className="block text-[11px]">esgotada</span>
                      </span>
                    ) : (
                      <Money cents={m.reserveClosing} />
                    )}
                  </TableCell>
                )}
                <TableCell className="text-right">
                  {m.closingBalance < 0 ? (
                    <span className="inline-flex flex-col items-end text-destructive">
                      <span className="flex items-center gap-1 text-sm font-medium">
                        <AlertTriangle className="size-3" aria-hidden="true" />
                        <SignedAmount cents={m.closingBalance} />
                      </span>
                      <span className="text-[11px] font-medium">falta descoberta</span>
                    </span>
                  ) : (
                    <span className="inline-flex flex-col items-end">
                      <SignedAmount cents={m.closingBalance} className="text-sm" />
                      {hadUncoveredShortfall && (
                        <span className="flex items-center gap-1 text-[11px] font-medium text-destructive">
                          <AlertTriangle className="size-3" aria-hidden="true" />
                          falta descoberta
                          {firstUncovered ? ` em ${dayMonth(firstUncovered)}` : ''}
                        </span>
                      )}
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
      {!tracked && (
        <p className="border-t px-4 py-2 text-xs text-muted-foreground">
          "Da reserva" mostra quanto sairia da reserva de emergência para a conta não ficar
          negativa.{' '}
          {reserveTrackedFrom
            ? `O saldo dela só é acompanhado a partir de ${formatIsoDate(reserveTrackedFrom)}.`
            : 'Informe o saldo dela em "Configurar renda" para acompanhar quanto resta.'}
        </p>
      )}
    </div>
  )
}
