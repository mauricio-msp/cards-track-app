import { ArrowRight, Lock, LockOpen } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { CloseInvoiceDialog } from '@/features/credit-card/components/invoice/close-invoice-dialog'
import { InvoiceClosingInfo } from '@/features/credit-card/components/invoice/invoice-closing-info'
import { InvoiceStatusBadge } from '@/features/credit-card/components/invoice/invoice-status-badge'
import { ReopenInvoiceDialog } from '@/features/credit-card/components/invoice/reopen-invoice-dialog'
import { useInvoice } from '@/features/credit-card/hooks'
import { nextPeriod } from '@/features/credit-card/lib/format-closing-info'
import { usePurchasesFilter } from '@/hooks/use-purchases-filter'

/**
 * Status badge + closing info of the invoice selected in the period filter, with the
 * close/reopen action the API allows for it (driven by the flags, not by the status).
 */
export function InvoiceStatusSummary({ cardId }: { cardId: string }) {
  const { data: invoice } = useInvoice(cardId)
  const filter = usePurchasesFilter()

  // A closed invoice waiting for its due date: new purchases already go to the next one
  function showOpenInvoice() {
    const next = nextPeriod(invoice)
    filter.setMonth(next.month)
    filter.setYear(next.year)
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <InvoiceStatusBadge status={invoice.status} />
      <InvoiceClosingInfo invoice={invoice} />

      {invoice.canClose && (
        <CloseInvoiceDialog cardId={cardId}>
          <Button size="xs" variant="outline">
            <Lock data-icon="inline-start" />
            Fechar fatura
          </Button>
        </CloseInvoiceDialog>
      )}

      {invoice.canReopen && (
        <ReopenInvoiceDialog
          cardId={cardId}
          month={invoice.month}
          year={invoice.year}
          naturalClosingDate={invoice.naturalClosingDate}
        >
          <Button size="xs" variant="outline">
            <LockOpen data-icon="inline-start" />
            Reabrir
          </Button>
        </ReopenInvoiceDialog>
      )}

      {invoice.status === 'closed' && !invoice.canReopen && (
        <Button size="xs" variant="ghost" onClick={showOpenInvoice}>
          Ver fatura aberta
          <ArrowRight data-icon="inline-end" />
        </Button>
      )}
    </div>
  )
}
