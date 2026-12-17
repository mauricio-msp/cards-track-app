import { zodResolver } from '@hookform/resolvers/zod'
import { type ReactElement, useMemo, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'

import { DatePickerInput } from '@/components/date-picker-input'
import { Button } from '@/components/ui/button'
import { CurrencyInput } from '@/components/ui/currency-input'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import type { InvoicePayment } from '@/features/credit-card/api/get-invoice'
import { useCreateInvoicePayment, useUpdateInvoicePayment } from '@/features/credit-card/hooks'
import {
  buildInvoicePaymentSchema,
  centsToBRLMask,
  fromDateOnly,
  type InvoicePaymentFormValues,
  toInvoicePaymentPayload,
} from '@/features/credit-card/lib/invoice-payment-form'
import { formatPrice } from '@/lib/utils'

type InvoicePaymentDialogProps = {
  cardId: string
  /** Highest value (cents) this payment may have: what is still open on the invoice,
   * plus the payment's own value when editing */
  maxCents: number
  /** Payment being edited; omitted to register a new one */
  payment?: InvoicePayment
  children: ReactElement
}

function PaymentForm({
  cardId,
  maxCents,
  payment,
  onDone,
  onPendingChange,
}: Omit<InvoicePaymentDialogProps, 'children'> & {
  onDone: () => void
  onPendingChange: (pending: boolean) => void
}) {
  const [today] = useState(() => new Date())
  const schema = useMemo(() => buildInvoicePaymentSchema(maxCents, today), [maxCents, today])
  const create = useCreateInvoicePayment(cardId)
  const update = useUpdateInvoicePayment(cardId)
  const isPending = create.isPending || update.isPending

  const form = useForm<InvoicePaymentFormValues>({
    resolver: zodResolver(schema),
    defaultValues: payment
      ? { amount: centsToBRLMask(payment.amount), paidAt: fromDateOnly(payment.paidAt) }
      : { amount: '', paidAt: today },
  })
  const {
    control,
    formState: { errors },
  } = form

  // Errors are reported by the hooks (toast); the dialog stays open to retry.
  const onSubmit = form.handleSubmit(values => {
    const input = toInvoicePaymentPayload(values)
    const options = {
      onSuccess: onDone,
      onSettled: () => onPendingChange(false),
    }
    onPendingChange(true)
    if (payment) update.mutate({ paymentId: payment.id, ...input }, options)
    else create.mutate(input, options)
  })

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      <FieldGroup className="gap-4">
        <Field data-invalid={!!errors.amount} className="gap-1">
          <FieldLabel htmlFor="invoice-payment-amount">Valor pago</FieldLabel>
          <Controller
            control={control}
            name="amount"
            render={({ field }) => (
              <CurrencyInput
                id="invoice-payment-amount"
                value={field.value}
                aria-invalid={!!errors.amount}
                aria-describedby="invoice-payment-amount-hint"
                onChange={e => field.onChange(e.target.value)}
              />
            )}
          />
          {errors.amount ? (
            <FieldError id="invoice-payment-amount-hint">{errors.amount.message}</FieldError>
          ) : (
            <p id="invoice-payment-amount-hint" className="text-xs text-muted-foreground">
              Até {formatPrice(maxCents / 100)} (restante da fatura)
            </p>
          )}
        </Field>

        <Field data-invalid={!!errors.paidAt} className="gap-1">
          <FieldLabel htmlFor="invoice-payment-date">Data do pagamento</FieldLabel>
          <Controller
            name="paidAt"
            control={control}
            render={({ field }) => (
              <DatePickerInput
                id="invoice-payment-date"
                aria-invalid={!!errors.paidAt}
                placeholder="Selecione uma data"
                value={field.value}
                disabledDays={{ after: today }}
                // The date is required: ignore the deselect of the current day
                onChange={date => date && field.onChange(date)}
              />
            )}
          />
          {errors.paidAt && <FieldError>{errors.paidAt.message}</FieldError>}
        </Field>
      </FieldGroup>

      <DialogFooter>
        <DialogClose render={<Button type="button" variant="outline" disabled={isPending} />}>
          Cancelar
        </DialogClose>
        <Button type="submit" disabled={isPending}>
          {isPending ? 'Salvando...' : payment ? 'Salvar alterações' : 'Registrar pagamento'}
        </Button>
      </DialogFooter>
    </form>
  )
}

/** Registers or edits a partial payment of the open invoice (RF-9, RF-14). */
export function InvoicePaymentDialog({
  cardId,
  maxCents,
  payment,
  children,
}: InvoicePaymentDialogProps) {
  const [open, setOpen] = useState(false)
  const [isPending, setIsPending] = useState(false)

  return (
    // Escape / outside click don't close it while the request is running
    <Dialog open={open} onOpenChange={next => !isPending && setOpen(next)}>
      <DialogTrigger render={children} />
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>{payment ? 'Editar pagamento' : 'Pagar parte da fatura'}</DialogTitle>
          <DialogDescription>
            O valor é abatido da fatura e libera limite na hora. Não altera o que cada membro deve.
          </DialogDescription>
        </DialogHeader>
        {/* Mounted only while open: fresh defaults every time */}
        {open && (
          <PaymentForm
            cardId={cardId}
            maxCents={maxCents}
            payment={payment}
            onDone={() => setOpen(false)}
            onPendingChange={setIsPending}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
