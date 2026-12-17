import {
  AlertTriangle,
  LifeBuoy,
  PiggyBank,
  Plus,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Vault,
  Wallet,
} from 'lucide-react'
import type { ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { HiddenValue } from '@/components/ui/hidden-value'
import { formatIsoDate } from '@/features/fixed-expenses/lib/schedule'
import type { ReserveRule } from '@/features/projection/api/schemas'
import { IncomeSettingsDialog } from '@/features/projection/components/income-settings-dialog'
import { formatPercent } from '@/features/projection/lib/income'
import type { ProjectionSummary } from '@/features/projection/lib/scenario'
import { cn, formatPrice } from '@/lib/utils'

function SummaryCard({
  title,
  icon,
  children,
  hint,
}: {
  title: string
  icon: ReactNode
  children: ReactNode
  hint?: ReactNode
}) {
  return (
    <Card className="gap-2">
      <CardHeader className="flex items-center justify-between">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
        <span aria-hidden="true" className="text-primary">
          {icon}
        </span>
      </CardHeader>
      <CardContent className="flex flex-col gap-0.5">
        <span className="text-2xl font-semibold tabular-nums">{children}</span>
        {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
      </CardContent>
    </Card>
  )
}

export function SignedAmount({ cents, className }: { cents: number; className?: string }) {
  const positive = cents >= 0
  return (
    <span
      className={cn(
        positive ? 'text-green-700 dark:text-green-400' : 'text-destructive',
        'tabular-nums',
        className,
      )}
    >
      <HiddenValue placeholder="****">
        {positive ? '+' : '-'} {formatPrice(Math.abs(cents) / 100)}
      </HiddenValue>
    </span>
  )
}

const money = (cents: number) => (
  <HiddenValue placeholder="****">{formatPrice(cents / 100)}</HiddenValue>
)

/**
 * Reserve left at the end: remaining balance, when it runs out, or a shortcut to inform it.
 * `trackedFrom` is the date an informed reserve is known from (null = never informed): periods
 * before it only show what would come out of the reserve (RF-9).
 */
function ReserveCard({
  summary,
  trackedFrom,
}: {
  summary: ProjectionSummary
  trackedFrom: string | null
}) {
  if (summary.reserveFinal === null && trackedFrom !== null) {
    return (
      <SummaryCard
        title="Reserva no fim do período"
        icon={<ShieldCheck className="size-4" />}
        hint="Antes disso, mostra só quanto sairia da reserva"
      >
        <span className="text-base">Acompanhada a partir de {formatIsoDate(trackedFrom)}</span>
      </SummaryCard>
    )
  }

  if (summary.reserveFinal === null) {
    return (
      <SummaryCard
        title="Reserva no fim do período"
        icon={<ShieldCheck className="size-4" />}
        hint="Informe o saldo para saber até onde ela cobre"
      >
        <IncomeSettingsDialog focus="reserve">
          <Button variant="outline" size="sm">
            <Plus />
            Informar reserva
          </Button>
        </IncomeSettingsDialog>
      </SummaryCard>
    )
  }

  // Same rule as the table: an empty reserve is exhausted, whether it ran out or started at 0
  if (summary.reserveFinal === 0) {
    return (
      <SummaryCard
        title="Reserva no fim do período"
        icon={<AlertTriangle className="size-4 text-destructive" />}
        hint={
          summary.uncoveredTotal > 0 ? (
            <span className="font-medium text-destructive">
              {money(summary.uncoveredTotal)} de falta descoberta
            </span>
          ) : (
            'Sem saldo para cobrir novas faltas'
          )
        }
      >
        <span className="text-xl text-destructive">
          {summary.reserveDepletedOn
            ? `Acaba em ${formatIsoDate(summary.reserveDepletedOn)}`
            : 'Esgotada'}
        </span>
      </SummaryCard>
    )
  }

  return (
    <SummaryCard
      title="Reserva no fim do período"
      icon={<ShieldCheck className="size-4" />}
      hint="Depois das retiradas, sobras guardadas e rendimento"
    >
      {money(summary.reserveFinal)}
    </SummaryCard>
  )
}

const monthsLabel = (count: number) => `${count} ${count === 1 ? 'mês' : 'meses'}`

/** Surplus sent to the reserve on salary days (RF-15). */
function DepositCard({ summary, rule }: { summary: ProjectionSummary; rule: ReserveRule }) {
  const icon = <Vault className="size-4" />
  if (!rule.simulated) {
    return (
      <SummaryCard
        title="Guardado no período"
        icon={icon}
        hint="Período anterior ao mês da reserva"
      >
        <span className="text-muted-foreground">-</span>
      </SummaryCard>
    )
  }
  if (!rule.saveSurplus) {
    return (
      <SummaryCard
        title="Guardado no período"
        icon={icon}
        hint='Ligue "Guardar a sobra na reserva" em "Configurar renda"'
      >
        <span className="text-base text-muted-foreground">Sobra fica na conta</span>
      </SummaryCard>
    )
  }
  return (
    <SummaryCard
      title="Guardado no período"
      icon={icon}
      hint={
        summary.depositMonths > 0
          ? `Sobra do salário em ${monthsLabel(summary.depositMonths)}`
          : 'Nada sobra no dia do salário'
      }
    >
      {money(summary.depositTotal)}
    </SummaryCard>
  )
}

/** Reserve yield over the period, or a shortcut to inform the CDI (RF-16). */
function YieldCard({ summary, rule }: { summary: ProjectionSummary; rule: ReserveRule }) {
  const icon = <TrendingUp className="size-4" />
  if (!rule.simulated) {
    return (
      <SummaryCard
        title="Rendimento no período"
        icon={icon}
        hint="Período anterior ao mês da reserva"
      >
        <span className="text-muted-foreground">-</span>
      </SummaryCard>
    )
  }
  if (rule.cdiAnnualRate === null || rule.cdiPercentage === null) {
    return (
      <SummaryCard
        title="Rendimento no período"
        icon={icon}
        hint="Informe o CDI para a reserva render"
      >
        <IncomeSettingsDialog focus="cdi">
          <Button variant="outline" size="sm">
            <Plus />
            Informar CDI
          </Button>
        </IncomeSettingsDialog>
      </SummaryCard>
    )
  }
  const rate = (
    <HiddenValue placeholder="**">
      {formatPercent(rule.cdiPercentage)} do CDI ({formatPercent(rule.cdiAnnualRate)} a.a.)
    </HiddenValue>
  )
  if (summary.reserveFinal === null) {
    return (
      <SummaryCard
        title="Rendimento no período"
        icon={icon}
        hint={<>Informe o saldo da reserva para calcular · {rate}</>}
      >
        <span className="text-muted-foreground">-</span>
      </SummaryCard>
    )
  }
  return (
    <SummaryCard title="Rendimento no período" icon={icon} hint={rate}>
      {money(summary.yieldTotal)}
    </SummaryCard>
  )
}

/** Header cards of the projection for the selected scenario. */
export function ProjectionSummaryCards({
  summary,
  extrasCounted,
  reserveTrackedFrom,
  reserveRule,
}: {
  summary: ProjectionSummary
  extrasCounted: boolean
  /** Date the informed reserve is known from; null = no reserve informed */
  reserveTrackedFrom: string | null
  reserveRule: ReserveRule
}) {
  // Two rows on wide screens: money of the period first, then how the reserve moved
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <SummaryCard title="Salário líquido" icon={<Wallet className="size-4" />}>
        <HiddenValue placeholder="****">{formatPrice(summary.netSalary / 100)}</HiddenValue>
      </SummaryCard>
      <SummaryCard
        title="Extras no período"
        icon={<Sparkles className="size-4" />}
        hint={
          extrasCounted ? 'Férias, 13º, saque-aniversário' : 'Ignorados no cenário "Sem extras"'
        }
      >
        <HiddenValue placeholder="****">{formatPrice(summary.extrasTotal / 100)}</HiddenValue>
      </SummaryCard>
      <SummaryCard
        title="Saldo no fim do período"
        icon={<PiggyBank className="size-4" />}
        hint={
          summary.finalBalance >= 0 ? (
            'Em conta após o último mês'
          ) : (
            <span className="font-medium text-destructive">
              Faltaria dinheiro: falta descoberta
            </span>
          )
        }
      >
        <SignedAmount cents={summary.finalBalance} />
      </SummaryCard>
      <ReserveCard summary={summary} trackedFrom={reserveTrackedFrom} />
      <DepositCard summary={summary} rule={reserveRule} />
      <YieldCard summary={summary} rule={reserveRule} />
      <SummaryCard
        title="Da reserva no período"
        icon={<LifeBuoy className="size-4" />}
        hint={
          summary.reserveMonths > 0
            ? `Retirada em ${summary.reserveMonths} ${summary.reserveMonths === 1 ? 'mês' : 'meses'}`
            : 'Nada sai da reserva'
        }
      >
        {money(summary.reserveUsedTotal)}
      </SummaryCard>
    </div>
  )
}
