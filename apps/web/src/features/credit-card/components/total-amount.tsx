import { BadgeDollarSign, BanknoteArrowUp, Wallet } from 'lucide-react'
import React, { Suspense, useRef } from 'react'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { HiddenValue } from '@/components/ui/hidden-value'
import { InvoicePaymentSummaryDialog } from '@/features/credit-card/components/invoice-payment-summary-dialog'
import { InvoicePaymentDialog } from '@/features/credit-card/components/invoice/invoice-payment-dialog'
import { InvoicePaymentsList } from '@/features/credit-card/components/invoice/invoice-payments-list'
import {
  useCardPurchases,
  useInvoice,
  useInvoicePaymentSummary,
} from '@/features/credit-card/hooks'
import { cn, formatPrice } from '@/lib/utils'

function InvoicePaymentIndicator({ cardId }: { cardId: string }) {
  const { data } = useInvoicePaymentSummary(cardId)

  const hasLate = data.members.some(m => m.isLate === true)
  const hasSettled = data.members.some(m => m.isLate === false)
  const hasPayments = data.members.some(m => m.totalPaid > 0)

  if (!hasLate && !hasSettled && !hasPayments) return null

  const color = hasLate ? 'bg-amber-500' : hasSettled ? 'bg-green-500' : 'bg-blue-500'

  return <span className={`absolute top-1 right-1 size-1.5 rounded-full ${color}`} />
}

export function TotalAmount({ cardId }: { cardId: string }) {
  const [summaryOpen, setSummaryOpen] = React.useState(false)

  const { data: invoice } = useInvoice(cardId)
  // Own partial payments or credit rolled over from the previous invoice reduce the total
  const hasPayments = invoice.paymentsTotal > 0 || invoice.creditIn > 0
  const settled = hasPayments && invoice.netTotal === 0
  const totalRef = useRef<HTMLDivElement>(null)

  const {
    data: { purchases },
  } = useCardPurchases(cardId)

  return (
    <>
      <Card className="col-span-1 lg:col-span-2 xl:col-span-1">
        <CardHeader className="flex items-center">
          <CardTitle className="flex items-center gap-2">
            <BadgeDollarSign />
            Total da Fatura
          </CardTitle>
          <Button
            variant="ghost"
            size="icon"
            className="ml-auto shrink-0 relative"
            onClick={() => setSummaryOpen(true)}
            aria-label="Ver pagamentos dos membros"
          >
            <Wallet className="size-4" />
            <Suspense fallback={null}>
              <InvoicePaymentIndicator cardId={cardId} />
            </Suspense>
          </Button>
        </CardHeader>
        <CardContent className="mt-6 flex flex-1 flex-col gap-3">
          <div ref={totalRef} tabIndex={-1} className="flex flex-col gap-1 outline-none">
            {/* With partial payments the highlight is what is still left to pay (RF-10) */}
            {hasPayments && (
              <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                A pagar
              </span>
            )}
            <HiddenValue className="w-40 h-9">
              <span
                className={cn(
                  'text-3xl font-bold',
                  settled ? 'text-foreground' : 'text-destructive',
                )}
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
                  {formatPrice(invoice.creditOut / 100)} pagos a mais viram crédito na próxima
                  fatura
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

      <InvoicePaymentSummaryDialog
        cardId={cardId}
        open={summaryOpen}
        onOpenChange={setSummaryOpen}
      />
    </>
  )
}
