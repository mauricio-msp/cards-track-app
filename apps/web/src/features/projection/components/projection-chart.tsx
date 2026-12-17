import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  Rectangle,
  type RectangleProps,
  ReferenceLine,
  XAxis,
  YAxis,
} from 'recharts'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  type ChartConfig,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from '@/components/ui/chart'
import type { ScenarioMonth } from '@/features/projection/lib/scenario'
import { MONTHS } from '@/helpers/months'
import { useHideValuesStore } from '@/hooks/store/use-hide-values-store'
import { formatCompact, formatPrice } from '@/lib/utils'

const chartConfig = {
  income: { label: 'Renda', color: 'oklch(0.65 0.15 155)' },
  expenses: { label: 'Despesas', color: 'oklch(0.62 0.2 25)' },
  // Attention, not error: red stays for the uncovered shortfall. Hatched as a second cue (CVD)
  reserve: { label: 'Da reserva', color: 'oklch(0.68 0.14 75)' },
  // Money going into the reserve: teal, apart from income green and withdrawal amber
  deposit: { label: 'Pra reserva', color: 'oklch(0.6 0.1 190)' },
  result: { label: 'Saldo final', color: 'var(--foreground)' },
  // Darker than "Pra reserva": line and bar also differ by shape (dashed line vs. bar)
  reserveBalance: { label: 'Reserva', color: 'oklch(0.5 0.09 190)' },
} satisfies ChartConfig

type Point = { uncovered: boolean }

/** Balance dot; months with an uncovered shortfall get a red diamond and a text label. */
function BalanceDot({ cx, cy, payload }: { cx?: number; cy?: number; payload?: Point }) {
  if (cx === undefined || cy === undefined) return <g />
  if (!payload?.uncovered) return <circle cx={cx} cy={cy} r={3} fill="var(--color-result)" />
  return (
    <g>
      <path
        d={`M${cx},${cy - 6} L${cx + 6},${cy} L${cx},${cy + 6} L${cx - 6},${cy} Z`}
        fill="var(--destructive)"
        stroke="var(--background)"
        strokeWidth={2}
      />
      <text
        x={cx}
        y={cy - 10}
        textAnchor="middle"
        className="fill-destructive text-[10px] font-medium"
      >
        descoberta
      </text>
    </g>
  )
}

/**
 * Solid bar (the legend reads its fill) with the hatch on top as a second cue.
 * Recharts types the shape props as unknown; they are the bar's rectangle props.
 */
const renderReserveBar = (props: unknown) => {
  const rect = props as RectangleProps
  return (
    <g>
      <Rectangle {...rect} fill="var(--color-reserve)" />
      <Rectangle {...rect} fill="url(#reserve-hatch)" />
    </g>
  )
}

/** Tooltip row; reads the hide-values flag on render (the tooltip re-renders on hover). */
const tooltipFormatter = (value: unknown, name: unknown) => (
  <div className="flex w-full justify-between gap-4">
    <span className="text-muted-foreground">
      {chartConfig[name as keyof typeof chartConfig]?.label ?? String(name)}
    </span>
    <span className="font-medium tabular-nums">
      {useHideValuesStore.getState().hideValues ? '****' : formatPrice(Number(value) / 100)}
    </span>
  </div>
)

const renderBalanceDot = (props: { index?: number; cx?: number; cy?: number; payload?: Point }) => (
  <BalanceDot key={props.index} cx={props.cx} cy={props.cy} payload={props.payload} />
)

/** Income vs. expenses per month with the month result as a line (RF-15). The table is the text alternative. */
export function ProjectionChart({ months }: { months: ScenarioMonth[] }) {
  const { hideValues } = useHideValuesStore()
  const data = months.map(m => ({
    label: `${MONTHS[m.month].slice(0, 3)}/${String(m.year).slice(2)}`,
    income: m.receiptsTotal,
    expenses: m.billsTotal,
    // null = no bar and no tooltip row (Tooltip filters nulls) when nothing came from it
    reserve: m.reserveUsed || null,
    deposit: m.reserveDeposit?.amount || null,
    result: m.closingBalance,
    reserveBalance: m.reserveClosing,
    uncovered: m.lowestBalance < 0,
  }))
  const uncoveredMonths = data.filter(d => d.uncovered).map(d => d.label)
  // The reserve balance line needs a known balance (informed reserve, from its month on)
  const tracked = months.some(m => m.reserveClosing !== null)
  const hasDeposits = data.some(d => d.deposit !== null)

  return (
    <Card>
      <CardHeader>
        <CardTitle>Entradas x saídas</CardTitle>
        <CardDescription>
          Barras por mês, com o que saiu da reserva de emergência e o que sobrou e foi pra ela; a
          linha cheia mostra o saldo em conta no fim de cada mês
          {tracked ? ' e a tracejada, o saldo da reserva (em escala própria)' : ''}.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ChartContainer
          config={chartConfig}
          className="aspect-auto h-72 w-full"
          role="img"
          aria-label={`Gráfico de renda, despesas, valor retirado da reserva${
            hasDeposits ? ', valor guardado na reserva' : ''
          }, saldo final${tracked ? ' e saldo da reserva' : ''} por mês.${
            uncoveredMonths.length > 0 ? ` Falta descoberta em ${uncoveredMonths.join(', ')}.` : ''
          } Os valores estão na tabela abaixo.`}
        >
          <ComposedChart data={data} margin={{ left: 4, right: 4, top: 24 }}>
            <defs>
              <pattern
                id="reserve-hatch"
                width="6"
                height="6"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(45)"
              >
                <line x1="0" y1="0" x2="0" y2="6" stroke="var(--background)" strokeWidth="2" />
              </pattern>
            </defs>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} />
            <YAxis
              tickLine={false}
              axisLine={false}
              width={hideValues ? 8 : 64}
              tickFormatter={value => (hideValues ? '' : formatCompact(Number(value)))}
            />
            {/* Own hidden scale: the reserve balance would flatten the monthly bars */}
            {tracked && <YAxis yAxisId="reserve" orientation="right" hide />}
            <ReferenceLine y={0} stroke="var(--border)" />
            <ChartTooltip content={<ChartTooltipContent formatter={tooltipFormatter} />} />
            {/* Up to 6 series: wrap the items instead of letting them overflow on phones */}
            <ChartLegend
              content={<ChartLegendContent className="flex-wrap gap-y-1 *:whitespace-nowrap" />}
            />
            <Bar dataKey="income" fill="var(--color-income)" radius={[4, 4, 0, 0]} />
            <Bar dataKey="expenses" fill="var(--color-expenses)" radius={[4, 4, 0, 0]} />
            <Bar
              dataKey="reserve"
              fill="var(--color-reserve)"
              radius={[4, 4, 0, 0]}
              shape={renderReserveBar}
            />
            {hasDeposits && (
              <Bar dataKey="deposit" fill="var(--color-deposit)" radius={[4, 4, 0, 0]} />
            )}
            <Line
              dataKey="result"
              type="monotone"
              stroke="var(--color-result)"
              strokeWidth={2}
              dot={renderBalanceDot}
            />
            {tracked && (
              <Line
                yAxisId="reserve"
                dataKey="reserveBalance"
                type="monotone"
                stroke="var(--color-reserveBalance)"
                strokeWidth={2}
                strokeDasharray="5 4"
                dot={false}
              />
            )}
          </ComposedChart>
        </ChartContainer>
      </CardContent>
    </Card>
  )
}
