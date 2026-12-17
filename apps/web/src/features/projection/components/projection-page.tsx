import { ChevronLeft, ChevronRight, Plus, Settings2, Wallet } from 'lucide-react'
import { useMemo, useState } from 'react'

import { NAV_ITEMS } from '@/components/navigates/nav-items'
import { PageHeader } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import { HiddenValue } from '@/components/ui/hidden-value'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ExtraIncomeDialog } from '@/features/projection/components/extra-income-dialog'
import { ExtraIncomesList } from '@/features/projection/components/extra-incomes-list'
import { IncomeSettingsDialog } from '@/features/projection/components/income-settings-dialog'
import { MonthDetailSheet } from '@/features/projection/components/month-detail-sheet'
import { ProjectionChart } from '@/features/projection/components/projection-chart'
import { ProjectionSummaryCards } from '@/features/projection/components/projection-summary'
import { ProjectionTable } from '@/features/projection/components/projection-table'
import {
  useIncome,
  usePrefetchIncome,
  useProjection,
  useProjectionParams,
} from '@/features/projection/hooks/use-income'
import {
  type Scenario,
  summarizeScenario,
  toScenarioMonth,
} from '@/features/projection/lib/scenario'
import { MONTHS } from '@/helpers/months'
import { formatPrice } from '@/lib/utils'

function shiftPeriod(month: number, year: number, delta: number) {
  const index = year * 12 + month + delta
  return { month: ((index % 12) + 12) % 12, year: Math.floor(index / 12) }
}

export function ProjectionPage() {
  usePrefetchIncome()
  const {
    data: { months, memberId, reserveRule },
  } = useProjection()
  const {
    data: { salaries, settings },
  } = useIncome()
  const { scenario, setScenario, setPeriod, resetPeriod } = useProjectionParams()
  const [selected, setSelected] = useState<number | null>(null)

  const view = useMemo(() => months.map(m => toScenarioMonth(m, scenario)), [months, scenario])
  const summary = useMemo(
    // Full-month net salary of the first month that already has a salary in force
    () =>
      summarizeScenario(
        view,
        months.find(m => m.salaryWithoutExtras.gross > 0)?.salaryWithoutExtras.net ?? 0,
      ),
    [view, months],
  )

  // An informed reserve is known from the balance date on (RF-9); null = never informed
  const reserveTrackedFrom =
    settings.emergencyReserve !== null ? (settings.balanceDate ?? null) : null

  const first = months[0]
  const last = months.at(-1)

  if (salaries.length === 0) {
    return (
      <div className="p-4 pt-0">
        <Empty className="border border-dashed">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Wallet />
            </EmptyMedia>
            <EmptyTitle>Cadastre sua renda</EmptyTitle>
            <EmptyDescription>
              Informe salário bruto e descontos para ver quanto sobra ou falta em cada mês.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <IncomeSettingsDialog>
              <Button>
                <Settings2 />
                Configurar renda
              </Button>
            </IncomeSettingsDialog>
          </EmptyContent>
        </Empty>
      </div>
    )
  }

  return (
    <div className="flex min-w-0 flex-col gap-4 p-4 pt-0">
      <PageHeader>
        <PageHeader.Icon icon={NAV_ITEMS.projection.icon} />
        <PageHeader.Title>Projeção mensal</PageHeader.Title>
        <PageHeader.Description>
          Salário contra cartões e despesas fixas
          {settings.memberName ? ` de ${settings.memberName}` : ''}.
          {!memberId && ' Defina "meu membro" para incluir despesas.'}
        </PageHeader.Description>
        <PageHeader.Action className="flex-wrap">
          <ExtraIncomeDialog>
            <Button variant="outline">
              <Plus />
              Renda extra
            </Button>
          </ExtraIncomeDialog>
          <IncomeSettingsDialog>
            <Button variant="outline">
              <Settings2 />
              Configurar renda
            </Button>
          </IncomeSettingsDialog>
        </PageHeader.Action>
      </PageHeader>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs value={scenario} onValueChange={value => setScenario(value as Scenario)}>
          <TabsList aria-label="Cenário da projeção">
            <TabsTrigger value="with">Com extras</TabsTrigger>
            <TabsTrigger value="without">Sem extras</TabsTrigger>
          </TabsList>
        </Tabs>

        {first && last && (
          <div className="flex items-center gap-1">
            <Button
              size="icon"
              variant="ghost"
              aria-label="12 meses anteriores"
              onClick={() => setPeriod(shiftPeriod(first.month, first.year, -12))}
            >
              <ChevronLeft />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="tabular-nums"
              onClick={resetPeriod}
              title="Voltar para o mês atual"
            >
              {MONTHS[first.month].slice(0, 3)}/{first.year} - {MONTHS[last.month].slice(0, 3)}/
              {last.year}
            </Button>
            <Button
              size="icon"
              variant="ghost"
              aria-label="Próximos 12 meses"
              onClick={() => setPeriod(shiftPeriod(first.month, first.year, 12))}
            >
              <ChevronRight />
            </Button>
          </div>
        )}
      </div>

      {first && (
        <p className="text-sm text-muted-foreground">
          {MONTHS[first.month]}/{first.year} começa com{' '}
          <span className="font-medium text-foreground tabular-nums">
            <HiddenValue placeholder="****">
              {formatPrice((view[0]?.openingBalance ?? 0) / 100)}
            </HiddenValue>
          </span>
          , o que entrou em {MONTHS[(first.month + 11) % 12].toLowerCase()} (
          {scenario === 'with' ? 'salário e rendas extras' : 'só o salário'})
          {view[0] && view[0].reserveOpening !== null && (
            <>
              {' · '}reserva{' '}
              <span className="font-medium text-foreground tabular-nums">
                <HiddenValue placeholder="****">
                  {formatPrice(view[0].reserveOpening / 100)}
                </HiddenValue>
              </span>
            </>
          )}
          {' · '}o que faltar sai da reserva
        </p>
      )}

      <ProjectionSummaryCards
        summary={summary}
        extrasCounted={scenario === 'with'}
        reserveTrackedFrom={reserveTrackedFrom}
        reserveRule={reserveRule}
      />

      {/* Same 4-column grid as the summary cards: content spans 3, extras list spans 1 */}
      <div className="grid gap-4 xl:grid-cols-4">
        <div className="flex min-w-0 flex-col gap-4 xl:col-span-3">
          <ProjectionChart months={view} />
          <ProjectionTable
            months={view}
            onSelect={setSelected}
            reserveTrackedFrom={reserveTrackedFrom}
            reserveRule={reserveRule}
          />
        </div>
        {/* Direct grid child: fills the 4th column and stretches to the content height */}
        <ExtraIncomesList />
      </div>

      <MonthDetailSheet
        month={selected === null ? null : (months[selected] ?? null)}
        scenario={scenario}
        onOpenChange={open => !open && setSelected(null)}
      />
    </div>
  )
}
