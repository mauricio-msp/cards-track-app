import { CalendarClock } from 'lucide-react'

import type { Invoice } from '@/features/credit-card/api/get-invoice'
import { formatClosingInfo } from '@/features/credit-card/lib/format-closing-info'
import { cn } from '@/lib/utils'

type InvoiceClosingInfoProps = {
  invoice: Pick<Invoice, 'status' | 'closingDate' | 'closedManually'>
  className?: string
}

/** "Fecha em X dias (DD/MM)" / "Fechou em DD/MM · manual" (RF-21). */
export function InvoiceClosingInfo({ invoice, className }: InvoiceClosingInfoProps) {
  return (
    <span className={cn('inline-flex items-center gap-1 text-sm text-muted-foreground', className)}>
      <CalendarClock aria-hidden className="size-4" />
      {formatClosingInfo(invoice, new Date())}
    </span>
  )
}
