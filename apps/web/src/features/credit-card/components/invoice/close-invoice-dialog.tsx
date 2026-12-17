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
import { Skeleton } from '@/components/ui/skeleton'
import type { ClosePreview } from '@/features/credit-card/api/invoice-closing'
import { useCloseInvoice, useClosePreview } from '@/features/credit-card/hooks'
import { formatDayMonth, nextPeriod } from '@/features/credit-card/lib/format-closing-info'
import { MONTHS } from '@/helpers/months'

function movedText(n: number, nextLabel: string) {
  if (n === 0) return 'Nenhuma compra já lançada precisa ser movida.'
  if (n === 1) return `1 compra já lançada nesse período passa para ${nextLabel}.`
  return `${n} compras já lançadas nesse período passam para ${nextLabel}.`
}

function PreviewText({ preview }: { preview: ClosePreview }) {
  const next = nextPeriod(preview)
  const nextLabel = `${MONTHS[next.month]}/${next.year}`

  return (
    <>
      A fatura de{' '}
      <strong>
        {MONTHS[preview.month]}/{preview.year}
      </strong>{' '}
      será fechada hoje ({formatDayMonth(preview.closingDate)}), antes do fechamento previsto em{' '}
      {formatDayMonth(preview.naturalClosingDate)}. Compras feitas a partir de hoje vão para a
      fatura de {nextLabel}. {movedText(preview.affectedPurchases, nextLabel)} Você pode reabrir
      antes de {formatDayMonth(preview.naturalClosingDate)}.
    </>
  )
}

/** Confirms the manual closing of the open invoice, showing its effect first (RF-7). */
export function CloseInvoiceDialog({
  cardId,
  children,
}: {
  cardId: string
  children: ReactElement
}) {
  const [open, setOpen] = useState(false)
  const preview = useClosePreview(cardId, open)
  const { mutate, isPending } = useCloseInvoice(cardId)

  // Errors are reported by the hook (toast); the dialog stays open to retry or cancel.
  function handleConfirm() {
    mutate(undefined, { onSuccess: () => setOpen(false) })
  }

  return (
    <AlertDialog open={open} onOpenChange={next => !isPending && setOpen(next)}>
      <AlertDialogTrigger render={children} />
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Fechar fatura agora?</AlertDialogTitle>
          <AlertDialogDescription render={preview.isPending ? <div /> : undefined}>
            {preview.isPending ? (
              <div className="flex flex-col gap-2" aria-busy="true">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-3/4" />
              </div>
            ) : preview.isError ? (
              'Não foi possível simular o fechamento. Feche e tente novamente.'
            ) : (
              <PreviewText preview={preview.data} />
            )}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>Cancelar</AlertDialogCancel>
          <Button
            onClick={handleConfirm}
            disabled={isPending || !preview.isSuccess || preview.isFetching}
          >
            {isPending ? 'Fechando...' : 'Fechar fatura'}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
