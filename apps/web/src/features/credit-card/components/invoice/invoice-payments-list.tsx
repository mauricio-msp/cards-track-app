import { Pencil, Trash2 } from 'lucide-react'
import { type RefObject, useState } from 'react'

import { ActionAlertDialog } from '@/components/action-alert-dialog'
import { Button } from '@/components/ui/button'
import { HiddenValue } from '@/components/ui/hidden-value'
import type { Invoice, InvoicePayment } from '@/features/credit-card/api/get-invoice'
import { InvoicePaymentDialog } from '@/features/credit-card/components/invoice/invoice-payment-dialog'
import { useDeleteInvoicePayment } from '@/features/credit-card/hooks'
import { formatDayMonth } from '@/features/credit-card/lib/format-closing-info'
import { formatPrice } from '@/lib/utils'

function PaymentRow({
  cardId,
  payment,
  maxCents,
  editable,
  returnFocusRef,
}: {
  cardId: string
  payment: InvoicePayment
  /** Highest value this payment may be edited to */
  maxCents: number
  editable: boolean
  returnFocusRef?: RefObject<HTMLElement | null>
}) {
  const [deleteOpen, setDeleteOpen] = useState(false)
  const { mutate, isPending } = useDeleteInvoicePayment(cardId)
  const amount = formatPrice(payment.amount / 100)

  return (
    <li className="flex items-center gap-2 text-sm">
      <span className="text-muted-foreground tabular-nums">{formatDayMonth(payment.paidAt)}</span>
      <HiddenValue className="h-4 w-16">
        <span className="font-medium tabular-nums">{amount}</span>
      </HiddenValue>

      {editable && (
        <div className="ml-auto flex items-center gap-0.5">
          <InvoicePaymentDialog cardId={cardId} maxCents={maxCents} payment={payment}>
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label={`Editar pagamento de ${amount} em ${formatDayMonth(payment.paidAt)}`}
            >
              <Pencil />
            </Button>
          </InvoicePaymentDialog>
          <Button
            variant="ghost"
            size="icon-xs"
            className="text-destructive hover:text-destructive"
            onClick={() => setDeleteOpen(true)}
            disabled={isPending}
            aria-label={`Excluir pagamento de ${amount} em ${formatDayMonth(payment.paidAt)}`}
          >
            <Trash2 />
          </Button>
          <ActionAlertDialog
            open={deleteOpen}
            onOpenChange={setDeleteOpen}
            icon={<Trash2 />}
            intent="destructive"
            title="Excluir pagamento?"
            content={
              <p>
                O pagamento de <strong>{amount}</strong> volta a contar na fatura e no limite
                utilizado.
              </p>
            }
            isLoading={isPending}
            actionLabel="Excluir"
            // The row (and its trigger) disappears after deleting: send focus to a stable element
            returnFocusRef={returnFocusRef}
            onConfirm={() => mutate(payment.id, { onSuccess: () => setDeleteOpen(false) })}
          />
        </div>
      )}
    </li>
  )
}

/**
 * Partial payments of the invoice (RF-13). Editable while the invoice is the open one
 * (RF-14); read-only afterwards (RF-16).
 */
export function InvoicePaymentsList({
  cardId,
  invoice,
  returnFocusRef,
}: {
  cardId: string
  invoice: Pick<
    Invoice,
    'payments' | 'grossTotal' | 'paymentsTotal' | 'creditIn' | 'canEditPayments'
  >
  /** Where focus goes after a payment is deleted (its row unmounts) */
  returnFocusRef?: RefObject<HTMLElement | null>
}) {
  if (invoice.payments.length === 0) return null

  return (
    <section aria-label="Pagamentos antecipados" className="flex flex-col gap-1.5">
      <span className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
        Pagamentos antecipados
      </span>
      <ul className="flex flex-col gap-1">
        {invoice.payments.map(payment => (
          <PaymentRow
            key={payment.id}
            cardId={cardId}
            payment={payment}
            // Same rule as the API: credit + other payments + this one ≤ gross total
            maxCents={Math.max(
              0,
              invoice.grossTotal - invoice.creditIn - (invoice.paymentsTotal - payment.amount),
            )}
            editable={invoice.canEditPayments}
            returnFocusRef={returnFocusRef}
          />
        ))}
      </ul>
    </section>
  )
}
