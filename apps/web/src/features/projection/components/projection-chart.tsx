import { Bar, CartesianGrid, ComposedChart, Line, ReferenceLine, XAxis, YAxis } from 'recharts'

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
  result: { label: 'Saldo final', color: 'var(--foreground)' },
} satisfies ChartConfig

/** Income vs. expenses per month with the month result as a line (RF-15). The table is the text alternative. */
export function ProjectionChart({ months }: { months: ScenarioMonth[] }) {
  const { hideValues } = useHideValuesStore()
  const data = months.map(m => ({
    label: `${MONTHS[m.month].slice(0, 3)}/${String(m.year).slice(2)}`,
    income: m.receiptsTotal,
    expenses: m.billsTotal,
    result: m.closingBalance,
  }))

  return (
    <Card>
      <CardHeader>
        <CardTitle>Entradas x saídas</CardTitle>
        <CardDescription>
          Barras por mês; a linha mostra o saldo em conta no fim de cada mês.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ChartContainer
          config={chartConfig}
          className="aspect-auto h-72 w-full"
          role="img"
          aria-label="Gráfico de renda, despesas e resultado por mês. Os valores estão na tabela abaixo."
        >
          <ComposedChart data={data} margin={{ left: 4, right: 4 }}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} />
            <YAxis
              tickLine={false}
              axisLine={false}
              width={hideValues ? 8 : 64}
              tickFormatter={value => (hideValues ? '' : formatCompact(Number(value)))}
            />
            <ReferenceLine y={0} stroke="var(--border)" />
            <ChartTooltip
              content={
                <ChartTooltipContent
                  formatter={(value, name) => (
                    <div className="flex w-full justify-between gap-4">
                      <span className="text-muted-foreground">
                        {chartConfig[name as keyof typeof chartConfig]?.label ?? name}
                      </span>
                      <span className="font-medium tabular-nums">
                        {hideValues ? '****' : formatPrice(Number(value) / 100)}
                      </span>
                    </div>
                  )}
                />
              }
            />
            <ChartLegend content={<ChartLegendContent />} />
            <Bar dataKey="income" fill="var(--color-income)" radius={[4, 4, 0, 0]} />
            <Bar dataKey="expenses" fill="var(--color-expenses)" radius={[4, 4, 0, 0]} />
            <Line
              dataKey="result"
              type="monotone"
              stroke="var(--color-result)"
              strokeWidth={2}
              dot={{ r: 3 }}
            />
          </ComposedChart>
        </ChartContainer>
      </CardContent>
    </Card>
  )
}
