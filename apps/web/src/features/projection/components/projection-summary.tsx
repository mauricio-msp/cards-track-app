import { AlertTriangle, PiggyBank, Sparkles, Wallet } from 'lucide-react'
import type { ReactNode } from 'react'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { HiddenValue } from '@/components/ui/hidden-value'
import { formatIsoDate } from '@/features/fixed-expenses/lib/schedule'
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
        <span aria-hidden="true" className="text-muted-foreground">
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

/** Header cards of the projection for the selected scenario. */
export function ProjectionSummaryCards({
  summary,
  extrasCounted,
}: {
  summary: ProjectionSummary
  extrasCounted: boolean
}) {
  const short = summary.shortfallMonth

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
        title="Maior aperto"
        icon={<AlertTriangle className="size-4" />}
        hint={
          short
            ? `Saldo negativo em ${summary.shortfallMonths} ${summary.shortfallMonths === 1 ? 'mês' : 'meses'} antes da próxima entrada`
            : 'O saldo nunca fica negativo'
        }
      >
        {short?.lowestBalanceDate ? (
          <span className="flex items-baseline gap-2">
            {formatIsoDate(short.lowestBalanceDate)}
            <SignedAmount cents={short.lowestBalance} className="text-base" />
          </span>
        ) : (
          '-'
        )}
      </SummaryCard>
      <SummaryCard
        title="Saldo no fim do período"
        icon={<PiggyBank className="size-4" />}
        hint={summary.finalBalance >= 0 ? 'Em conta após o último mês' : 'Faltaria dinheiro'}
      >
        <SignedAmount cents={summary.finalBalance} />
      </SummaryCard>
    </div>
  )
}
