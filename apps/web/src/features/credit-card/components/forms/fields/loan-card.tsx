import { Landmark } from 'lucide-react'

import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'

type LoanCardProps = {
  isLoan: boolean
  setIsLoan: (value: boolean) => void
}

export function LoanCard({ isLoan, setIsLoan }: LoanCardProps) {
  return (
    <div
      data-active={isLoan || undefined}
      className="flex items-start justify-between gap-2 rounded-lg border p-3 transition-colors data-active:border-primary/50 data-active:bg-primary/5"
    >
      <div className="flex flex-col gap-0.5">
        <Label htmlFor="switch-loan" className="leading-tight">
          <Landmark className="size-4 text-primary" />
          Empréstimo no cartão
        </Label>
        <span id="switch-loan-description" className="text-xs text-muted-foreground">
          Prestações fixas cobradas na fatura. Não consome o limite do cartão.
        </span>
      </div>

      <Switch
        id="switch-loan"
        aria-describedby="switch-loan-description"
        checked={isLoan}
        onCheckedChange={setIsLoan}
      />
    </div>
  )
}
