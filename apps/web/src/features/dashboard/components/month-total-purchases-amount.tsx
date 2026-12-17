import { WalletIcon } from '@/components/icons/animated/wallet'
import { LoopIcon } from '@/components/icons/loop-icon'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { HiddenValue } from '@/components/ui/hidden-value'
import { useMonthTotalPurchasesAmount } from '@/features/dashboard/hooks/use-month-total-purchases-amount'
import { formatPrice } from '@/lib/utils'

export function MonthTotalPurchasesAmountCard() {
  const { data } = useMonthTotalPurchasesAmount()

  return (
    <Card data-icon-trigger>
      <CardHeader>
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-muted-foreground">Dívida Total (mês)</span>
          <LoopIcon icon={WalletIcon} size={20} className="text-primary" />
        </div>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col items-start justify-end">
        <HiddenValue className="h-8 w-32">
          <span className="text-2xl text-destructive">{formatPrice(data.totalAmount / 100)}</span>
        </HiddenValue>
        <span className="w-full truncate text-xs text-muted-foreground">
          Soma dos cartões em aberto do mês
        </span>
      </CardContent>
    </Card>
  )
}
