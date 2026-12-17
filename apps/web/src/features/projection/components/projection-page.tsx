import { ChevronLeft, ChevronRight, Plus, Settings2, Wallet } from 'lucide-react'
import { useMemo, useState } from 'react'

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
import { formatIsoDate } from '@/features/fixed-expenses/lib/schedule'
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
    data: { months, memberId, balanceDate },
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
    <div className="flex flex-col gap-4 p-4 pt-0 min-w-0">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Projeção mensal</h1>
          <p className="text-sm text-muted-foreground">
            Salário contra cartões e despesas fixas
            {settings.memberName ? ` de ${settings.memberName}` : ''}.
            {!memberId && ' Defina "meu membro" para incluir despesas.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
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
        </div>
      </div>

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

      <p className="text-sm text-muted-foreground">
        Saldo em conta em{' '}
        {formatIsoDate(
          balanceDate.endsWith('-00') ? balanceDate.replace('-00', '-01') : balanceDate,
        )}
        :{' '}
        <span className="font-medium text-foreground tabular-nums">
          <HiddenValue placeholder="****">
            {formatPrice((months[0]?.withExtras.openingBalance ?? 0) / 100)}
          </HiddenValue>
        </span>
        {' · '}contas até essa data já consideradas pagas
      </p>

      <ProjectionSummaryCards summary={summary} extrasCounted={scenario === 'with'} />

      {/* Same 4-column grid as the summary cards: content spans 3, extras list spans 1 */}
      <div className="grid gap-4 xl:grid-cols-4">
        <div className="flex flex-col gap-4 min-w-0 xl:col-span-3">
          <ProjectionChart months={view} />
          <ProjectionTable months={view} onSelect={setSelected} />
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
