import { CircleCheck, Lock, LockOpen, type LucideIcon } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import type { InvoiceStatus } from '@/features/credit-card/lib/format-closing-info'
import { cn } from '@/lib/utils'

const STATUS: Record<
  InvoiceStatus,
  { label: string; icon: LucideIcon; variant: 'outline' | 'secondary' | 'default' }
> = {
  open: { label: 'Aberta', icon: LockOpen, variant: 'outline' },
  closed: { label: 'Fechada', icon: Lock, variant: 'secondary' },
  paid: { label: 'Paga', icon: CircleCheck, variant: 'default' },
}

/** Invoice status as icon + text, so it never relies on color alone (RF-17). */
export function InvoiceStatusBadge({ status }: { status: InvoiceStatus }) {
  const { label, icon: Icon, variant } = STATUS[status]
  return (
    <Badge variant={variant}>
      <Icon aria-hidden />
      <span className="sr-only">Fatura </span>
      <span>{label}</span>
    </Badge>
  )
}

/** Compact variant for tight spaces (sidebar): icon only, status still announced. */
export function InvoiceStatusIcon({
  status,
  className,
}: {
  status: InvoiceStatus
  className?: string
}) {
  const { label, icon: Icon } = STATUS[status]
  const text = `Fatura ${label.toLowerCase()}`
  return (
    <span title={text} className={cn('inline-flex text-muted-foreground', className)}>
      <Icon aria-hidden className="size-3.5" />
      <span className="sr-only">{text}</span>
    </span>
  )
}
