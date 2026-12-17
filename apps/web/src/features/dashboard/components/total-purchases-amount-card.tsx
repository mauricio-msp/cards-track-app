import { WalletIcon } from '@/components/icons/animated/wallet'
import { LoopIcon } from '@/components/icons/loop-icon'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { HiddenValue } from '@/components/ui/hidden-value'
import { useTotalPurchasesAmount } from '@/features/dashboard/hooks/use-total-purchases-amount'
import { formatPrice } from '@/lib/utils'

export function TotalPurchasesAmountCard() {
  const { data } = useTotalPurchasesAmount()

  return (
    <Card data-icon-trigger>
      <CardHeader>
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-muted-foreground">Dívida Total</span>
          <LoopIcon icon={WalletIcon} size={20} className="text-primary" />
        </div>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col items-start justify-end">
        <HiddenValue className="h-8 w-32">
          <span className="text-2xl text-destructive">{formatPrice(data.totalAmount / 100)}</span>
        </HiddenValue>
        <span className="text-xs text-muted-foreground">Soma de todos os cartões</span>
      </CardContent>
    </Card>
  )
}
