import { BadgeDollarSign, BanknoteArrowUp } from 'lucide-react'
import { useRef } from 'react'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { HiddenValue } from '@/components/ui/hidden-value'
import { InvoicePaymentDialog } from '@/features/credit-card/components/invoice/invoice-payment-dialog'
import { InvoicePaymentsList } from '@/features/credit-card/components/invoice/invoice-payments-list'
import { useCardPurchases, useInvoice } from '@/features/credit-card/hooks'
import { cn, formatPrice } from '@/lib/utils'

export function TotalAmount({ cardId }: { cardId: string }) {
  const { data: invoice } = useInvoice(cardId)
  // Own partial payments or credit rolled over from the previous invoice reduce the total
  const hasPayments = invoice.paymentsTotal > 0 || invoice.creditIn > 0
  const settled = hasPayments && invoice.netTotal === 0
  const totalRef = useRef<HTMLDivElement>(null)

  const {
    data: { purchases },
  } = useCardPurchases(cardId)

  return (
    <Card className="col-span-1 lg:col-span-2 xl:col-span-1">
      <CardHeader className="flex items-center">
        <CardTitle className="flex items-center gap-2">
          <BadgeDollarSign />
          Total da Fatura
        </CardTitle>
      </CardHeader>
      <CardContent className="mt-6 flex flex-1 flex-col gap-3">
        <div ref={totalRef} tabIndex={-1} className="flex flex-col gap-1 outline-none">
          {/* With partial payments the highlight is what is still left to pay (RF-10) */}
          {hasPayments && (
            <span className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              A pagar
            </span>
          )}
          <HiddenValue className="h-9 w-40">
            <span
              className={cn('text-3xl font-bold', settled ? 'text-foreground' : 'text-destructive')}
            >
              {formatPrice((hasPayments ? invoice.netTotal : invoice.grossTotal) / 100)}
            </span>
          </HiddenValue>
          {hasPayments && (
            <HiddenValue className="h-5 w-56">
              <span className="text-sm text-muted-foreground">
                Total {formatPrice(invoice.grossTotal / 100)}
                {invoice.paymentsTotal > 0 &&
                  ` · pago antecipado ${formatPrice(invoice.paymentsTotal / 100)}`}
                {invoice.creditIn > 0 &&
                  ` · crédito da fatura anterior ${formatPrice(invoice.creditIn / 100)}`}
              </span>
            </HiddenValue>
          )}
          {invoice.creditOut > 0 && (
            <HiddenValue className="h-5 w-56">
              <span className="text-sm text-muted-foreground">
                {formatPrice(invoice.creditOut / 100)} pagos a mais viram crédito na próxima fatura
              </span>
            </HiddenValue>
          )}
          <span className="text-sm text-muted-foreground">
            {purchases.length} despesa(s) registrada(s)
          </span>
        </div>

        <InvoicePaymentsList cardId={cardId} invoice={invoice} returnFocusRef={totalRef} />

        {invoice.canAddPayment && (
          <InvoicePaymentDialog cardId={cardId} maxCents={invoice.netTotal}>
            <Button variant="outline" size="sm" className="self-start">
              <BanknoteArrowUp data-icon="inline-start" />
              Pagar parte da fatura
            </Button>
          </InvoicePaymentDialog>
        )}
      </CardContent>
    </Card>
  )
}
