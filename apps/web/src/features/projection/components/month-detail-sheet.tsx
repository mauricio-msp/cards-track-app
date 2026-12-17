import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  LifeBuoy,
  TrendingUp,
  Vault,
  Wallet,
} from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { HiddenValue } from '@/components/ui/hidden-value'
import { Separator } from '@/components/ui/separator'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { formatIsoDate } from '@/features/fixed-expenses/lib/schedule'
import type { ProjectionMonth } from '@/features/projection/api/schemas'
import { SignedAmount } from '@/features/projection/components/projection-summary'
import {
  eventLabel,
  monthNameOf,
  type Scenario,
  type TimelineDeposit,
  type TimelineYield,
  timeline,
  toScenarioMonth,
} from '@/features/projection/lib/scenario'
import { MONTHS } from '@/helpers/months'
import { cn, formatPrice } from '@/lib/utils'

const money = (cents: number) => (
  <HiddenValue placeholder="****">{formatPrice(cents / 100)}</HiddenValue>
)

const dayMonth = (iso: string) => formatIsoDate(iso).slice(0, 5)
const ROW =
  'grid grid-cols-[3rem_1fr_auto] items-center gap-2 border-b py-2 text-sm last:border-b-0'
const RESERVE_TEXT = 'text-teal-700 dark:text-teal-400'

/**
 * Salary day, before the money comes in: the surplus sent to the reserve and, when the next cycle
 * needs part of it, what stayed in the account and for which month (PRD reserva-sobra-sem-uso).
 */
function DepositRow({ item }: { item: TimelineDeposit }) {
  const sent = item.amount > 0
  // What stayed in the account is not reserve money: neutral color, apart from the teal of the sent
  const kept =
    item.retained > 0 ? (
      <span className="text-foreground">
        {money(item.retained)} ficou na conta
        {item.shortfallDate ? ` pra cobrir ${monthNameOf(item.shortfallDate)}` : ''}
      </span>
    ) : null
  const Icon = sent ? Vault : Wallet
  return (
    // A wrapped line keeps date, icon and balance on its first line
    <li className={cn(ROW, kept && 'items-start')}>
      <span className="text-xs text-muted-foreground tabular-nums">{dayMonth(item.date)}</span>
      <span
        className={cn(
          'flex min-w-0 gap-1.5 font-medium',
          kept ? 'items-start' : 'items-center',
          sent && RESERVE_TEXT,
        )}
      >
        <Icon
          className={cn('size-3.5 shrink-0', kept && 'mt-0.5', !sent && 'text-muted-foreground')}
          aria-hidden="true"
        />
        {/* The reason for what stayed must be read in full: wrap instead of truncating */}
        <span className={kept ? 'min-w-0' : 'truncate'}>
          {sent && kept ? (
            <>
              {money(item.amount)} foi pra reserva - {kept}
            </>
          ) : sent ? (
            <>{money(item.amount)} foi pra reserva</>
          ) : (
            <>{kept} - nada foi pra reserva</>
          )}
        </span>
      </span>
      <span className="text-[11px] text-muted-foreground tabular-nums">
        saldo {money(item.balance)}
      </span>
    </li>
  )
}

/** Reserve yield on the last day: it goes to the reserve, the account does not change (RF-21). */
function YieldRow({ item }: { item: TimelineYield }) {
  return (
    <li className={ROW}>
      <span className="text-xs text-muted-foreground tabular-nums">{dayMonth(item.date)}</span>
      <span className={cn('flex min-w-0 items-center gap-1.5', RESERVE_TEXT)}>
        <TrendingUp className="size-3.5 shrink-0" aria-hidden="true" />
        <span className="truncate">Rendimento da reserva</span>
      </span>
      <span className={cn('tabular-nums', RESERVE_TEXT)}>+ {money(item.amount)}</span>
    </li>
  )
}

/** Dated timeline of a month: each receipt/bill with the account balance right after it. */
export function MonthDetailSheet({
  month,
  scenario,
  onOpenChange,
}: {
  month: ProjectionMonth | null
  scenario: Scenario
  onOpenChange: (open: boolean) => void
}) {
  const view = month ? toScenarioMonth(month, scenario) : null
  const salary = month ? (scenario === 'with' ? month.salary : month.salaryWithoutExtras) : null

  return (
    <Sheet open={!!month} onOpenChange={onOpenChange}>
      <SheetContent className="overflow-y-auto sm:max-w-md">
        {month && view && salary && (
          <>
            <SheetHeader>
              <SheetTitle>
                {MONTHS[month.month]}/{month.year}
              </SheetTitle>
              <SheetDescription>
                Entradas e saídas por data · {scenario === 'with' ? 'com' : 'sem'} rendas extras
              </SheetDescription>
            </SheetHeader>

            <div className="flex flex-col gap-4 px-4 pb-6">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Saldo no início</span>
                <span className="font-medium tabular-nums">{money(view.openingBalance)}</span>
              </div>

              <ol className="flex flex-col">
                {timeline(view).map(event => {
                  if (event.kind === 'deposit') {
                    return <DepositRow key={`deposit-${event.date}`} item={event} />
                  }
                  if (event.kind === 'yield') {
                    return <YieldRow key={`yield-${event.date}`} item={event} />
                  }
                  const isIn = event.sign > 0
                  const label = eventLabel(event)
                  return (
                    <li key={`${event.id}-${event.date}`} className={ROW}>
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {dayMonth(event.date)}
                      </span>
                      <span className="flex min-w-0 items-center gap-1.5">
                        {isIn ? (
                          <ArrowDownLeft
                            className="size-3.5 shrink-0 text-green-700 dark:text-green-400"
                            aria-label="Entrada"
                          />
                        ) : (
                          <ArrowUpRight
                            className="size-3.5 shrink-0 text-destructive"
                            aria-label="Saída"
                          />
                        )}
                        <span className="truncate">{label}</span>
                        {event.isEstimated && (
                          <Badge variant="outline" className="border-dashed text-[10px]">
                            Estimado
                          </Badge>
                        )}
                      </span>
                      <span className="flex flex-col items-end tabular-nums">
                        <span className={cn(isIn ? 'text-green-700 dark:text-green-400' : '')}>
                          {isIn ? '+' : '-'} {money(event.amount)}
                        </span>
                        <span
                          className={cn(
                            'text-[11px]',
                            event.balance < 0
                              ? 'font-medium text-destructive'
                              : 'text-muted-foreground',
                          )}
                        >
                          saldo {money(event.balance)}
                        </span>
                      </span>
                      {(event.fromReserve > 0 || event.uncovered > 0) && (
                        <span className="col-start-2 col-end-4 flex flex-col items-end gap-0.5 text-xs">
                          {event.fromReserve > 0 && (
                            <span className="flex items-center gap-1 font-medium text-amber-700 dark:text-amber-400">
                              <LifeBuoy className="size-3" aria-hidden="true" />
                              {money(event.fromReserve)} saiu da reserva
                            </span>
                          )}
                          {event.uncovered > 0 && (
                            <span className="flex items-center gap-1 font-medium text-destructive">
                              <AlertTriangle className="size-3" aria-hidden="true" />
                              {money(event.uncovered)} sem cobertura
                            </span>
                          )}
                        </span>
                      )}
                    </li>
                  )
                })}
              </ol>

              <Separator />

              <div className="flex items-center justify-between font-semibold">
                <span>{view.result >= 0 ? 'Sobra no mês' : 'Falta no mês'}</span>
                <SignedAmount cents={view.result} className="text-lg" />
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Saldo no fim do mês</span>
                <SignedAmount cents={view.closingBalance} />
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Da reserva no mês</span>
                <span className="font-medium tabular-nums">
                  {view.reserveUsed > 0 ? money(view.reserveUsed) : '-'}
                </span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Pra reserva no mês</span>
                <span className="font-medium tabular-nums">
                  {view.reserveDeposit ? money(view.reserveDeposit.amount) : '-'}
                </span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Ficou na conta no mês</span>
                <span className="font-medium tabular-nums">
                  {view.reserveRetained ? money(view.reserveRetained.amount) : '-'}
                </span>
              </div>
              {view.reserveClosing !== null && (
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Rendimento no mês</span>
                  <span className="font-medium tabular-nums">
                    {view.reserveYield > 0 ? money(view.reserveYield) : '-'}
                  </span>
                </div>
              )}
              {view.reserveClosing !== null && (
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Reserva no fim do mês</span>
                  <span className="font-medium tabular-nums">{money(view.reserveClosing)}</span>
                </div>
              )}
              {view.lowestBalance < 0 && (
                <p
                  role="note"
                  className="flex gap-2 rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-destructive"
                >
                  <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  <span>
                    {/* No date: the lowest balance is the one carried from the previous month */}
                    {view.lowestBalanceDate
                      ? `Falta descoberta em ${formatIsoDate(view.lowestBalanceDate)}`
                      : 'Falta descoberta desde o mês anterior'}{' '}
                    <span className="whitespace-nowrap">({money(view.lowestBalance)})</span>: a
                    reserva não cobre tudo e a conta fica negativa até a próxima entrada.
                  </span>
                </p>
              )}

              <Separator />

              <section aria-labelledby="detail-salary" className="text-sm">
                <h3 id="detail-salary" className="mb-1 font-semibold">
                  Salário pago em {formatIsoDate(salary.payDate)}
                </h3>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-0.5 text-muted-foreground">
                  <dt>
                    Bruto{salary.workedDays < 30 ? ` (${salary.workedDays} dias trabalhados)` : ''}
                  </dt>
                  <dd className="text-right tabular-nums">{money(salary.gross)}</dd>
                  <dt>INSS</dt>
                  <dd className="text-right tabular-nums">- {money(salary.inss)}</dd>
                  <dt>IRRF</dt>
                  <dd className="text-right tabular-nums">- {money(salary.irrf)}</dd>
                  <dt>Outros descontos</dt>
                  <dd className="text-right tabular-nums">- {money(salary.deductions)}</dd>
                  <dt className="font-medium text-foreground">Líquido</dt>
                  <dd className="text-right font-medium text-foreground tabular-nums">
                    {money(salary.net)}
                  </dd>
                </dl>
              </section>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}
