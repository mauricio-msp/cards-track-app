import { ArrowDownLeft, ArrowUpRight } from 'lucide-react'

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
import { EXTRA_INCOME_LABELS, type ProjectionMonth } from '@/features/projection/api/schemas'
import { SignedAmount } from '@/features/projection/components/projection-summary'
import { type Scenario, timeline, toScenarioMonth } from '@/features/projection/lib/scenario'
import { MONTHS } from '@/helpers/months'
import { cn, formatPrice } from '@/lib/utils'

const money = (cents: number) => (
  <HiddenValue placeholder="****">{formatPrice(cents / 100)}</HiddenValue>
)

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
      <SheetContent className="sm:max-w-md overflow-y-auto">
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
                  const isIn = event.sign > 0
                  const label =
                    event.type === 'extra' && event.extraKind && event.label === event.extraKind
                      ? EXTRA_INCOME_LABELS[event.extraKind]
                      : event.type === 'card'
                        ? `Fatura ${event.label}`
                        : event.label
                  return (
                    <li
                      key={`${event.id}-${event.date}`}
                      className="grid grid-cols-[3rem_1fr_auto] items-center gap-2 border-b py-2 text-sm last:border-b-0"
                    >
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {formatIsoDate(event.date).slice(0, 5)}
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
                              ? 'text-destructive font-medium'
                              : 'text-muted-foreground',
                          )}
                        >
                          saldo {money(event.balance)}
                        </span>
                      </span>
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
              {view.lowestBalance < 0 && view.lowestBalanceDate && (
                <p className="rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-destructive">
                  O saldo fica negativo em {formatIsoDate(view.lowestBalanceDate)} (
                  {money(view.lowestBalance)}): faltará dinheiro antes da próxima entrada.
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
                  <dd className="text-right font-medium tabular-nums text-foreground">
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
