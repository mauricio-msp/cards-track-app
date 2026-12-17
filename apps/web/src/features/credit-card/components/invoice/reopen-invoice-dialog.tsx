import { type ReactElement, useState } from 'react'

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { useReopenInvoice } from '@/features/credit-card/hooks'
import { formatDayMonth } from '@/features/credit-card/lib/format-closing-info'
import { MONTHS } from '@/helpers/months'

type ReopenInvoiceDialogProps = {
  cardId: string
  month: number
  year: number
  /** Regular closing date the invoice goes back to, `YYYY-MM-DD` */
  naturalClosingDate: string
  children: ReactElement
}

/** Confirms undoing a manual closing (RF-6). */
export function ReopenInvoiceDialog({
  cardId,
  month,
  year,
  naturalClosingDate,
  children,
}: ReopenInvoiceDialogProps) {
  const [open, setOpen] = useState(false)
  const { mutate, isPending } = useReopenInvoice(cardId)

  // Errors are reported by the hook (toast); the dialog stays open to retry or cancel.
  function handleConfirm() {
    mutate({ month, year }, { onSuccess: () => setOpen(false) })
  }

  return (
    <AlertDialog open={open} onOpenChange={next => !isPending && setOpen(next)}>
      <AlertDialogTrigger render={children} />
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Reabrir fatura?</AlertDialogTitle>
          <AlertDialogDescription>
            A fatura de{' '}
            <strong>
              {MONTHS[month]}/{year}
            </strong>{' '}
            volta a fechar na data prevista ({formatDayMonth(naturalClosingDate)}). As compras que o
            fechamento manual moveu para a fatura seguinte voltam para ela.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>Cancelar</AlertDialogCancel>
          <Button onClick={handleConfirm} disabled={isPending}>
            {isPending ? 'Reabrindo...' : 'Reabrir fatura'}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
