import { CalendarClock, ReceiptText } from 'lucide-react'
import { useState } from 'react'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { HiddenValue } from '@/components/ui/hidden-value'
import type { PendingEstimate } from '@/features/fixed-expenses/api/get-pending-estimates'
import { ConfirmAmountDialog } from '@/features/fixed-expenses/components/confirm-amount-dialog'
import { usePendingEstimates } from '@/features/fixed-expenses/hooks/use-fixed-expenses'
import { formatIsoDate } from '@/features/fixed-expenses/lib/schedule'
import { MONTHS } from '@/helpers/months'
import { formatPrice } from '@/lib/utils'

function monthName(isoDate: string) {
  return MONTHS[Number(isoDate.slice(5, 7)) - 1].toLowerCase()
}

/**
 * Reminds the variable bills (power, water) still estimated that are due within 7 days or overdue,
 * so the user informs the real amount and date. Renders nothing while loading, on error or with
 * none. One dialog serves every item and lives outside the list, so it can finish closing (and
 * return focus) even when the confirmed item disappears.
 */
export function PendingEstimatesAlert() {
  const { items } = usePendingEstimates()
  const [selected, setSelected] = useState<PendingEstimate | null>(null)
  const [open, setOpen] = useState(false)

  const count = items.length
  return (
    <>
      {count > 0 && (
        <Alert role="region" aria-labelledby="pending-estimates-title">
          <ReceiptText aria-hidden="true" />
          {/* Only the count is a live region: re-reading the whole list on every change is noisy */}
          <AlertTitle id="pending-estimates-title" role="status">
            {count === 1
              ? '1 conta com valor ainda estimado'
              : `${count} contas com valor ainda estimado`}
          </AlertTitle>
          <AlertDescription>
            <p>Informe o valor real para manter a projeção de saldo certa.</p>
            <ul className="mt-2 w-full divide-y">
              {items.map(item => (
                <li
                  key={`${item.fixedExpenseId}-${item.number}`}
                  className="flex flex-wrap items-center justify-between gap-2 py-2 first:pt-0 last:pb-0"
                >
                  <div className="flex min-w-0 flex-col">
                    <span className="truncate font-medium text-foreground">
                      {item.name} - {monthName(item.dueDate)}
                    </span>
                    <span className="flex flex-wrap items-center gap-1 text-xs">
                      <CalendarClock className="size-3" aria-hidden="true" />
                      Previsto para {formatIsoDate(item.dueDate)} · estimado{' '}
                      <HiddenValue placeholder="****">{formatPrice(item.amount / 100)}</HiddenValue>
                      {item.isOverdue && (
                        <Badge variant="destructive" className="ml-1">
                          Vencida
                        </Badge>
                      )}
                    </span>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setSelected(item)
                      setOpen(true)
                    }}
                    aria-label={`Informar valor de ${item.name} previsto para ${formatIsoDate(item.dueDate)}`}
                  >
                    Informar valor
                  </Button>
                </li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}

      {selected && (
        <ConfirmAmountDialog
          key={`${selected.fixedExpenseId}-${selected.number}-${selected.amount}`}
          open={open}
          onOpenChange={setOpen}
          fixedExpenseId={selected.fixedExpenseId}
          number={selected.number}
          name={selected.name}
          dueDate={selected.dueDate}
          estimate={selected.amount}
        />
      )}
    </>
  )
}
