import { TrendingDownIcon } from '@/components/icons/animated/trending-down'
import { LoopIcon } from '@/components/icons/loop-icon'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { HiddenValue } from '@/components/ui/hidden-value'
import { useMonthLowestPurchasesAmount } from '@/features/dashboard/hooks/use-month-lowest-purchases-amount'
import { formatPrice } from '@/lib/utils'

export function MonthLowestPurchasesAmountCard() {
  const { data } = useMonthLowestPurchasesAmount()

  return (
    <Card data-icon-trigger>
      <CardHeader>
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-muted-foreground">Menor Compra (mês)</span>
          <LoopIcon icon={TrendingDownIcon} size={20} className="text-primary" />
        </div>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col items-start justify-end">
        <span className="text-2xl text-foreground">
          {data.cards.length ? (
            <span className="capitalize">{data.cards.map(card => card.cardName).join(' - ')}</span>
          ) : (
            'Sem cartões com dívidas'
          )}
        </span>
        <HiddenValue className="h-4 w-24">
          <span className="text-xs text-destructive">{formatPrice(data.amount / 100)}</span>
        </HiddenValue>
      </CardContent>
    </Card>
  )
}
