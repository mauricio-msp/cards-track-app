import { Check, Loader } from 'lucide-react'
import { type FormEvent, useRef, useState } from 'react'

import { DatePickerInput } from '@/components/date-picker-input'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from '@/components/ui/input-group'
import { useUpdateFixedExpenseInstallment } from '@/features/fixed-expenses/hooks/use-fixed-expense-mutations'
import { centsToInput, fromIsoDate, toIsoDate } from '@/features/fixed-expenses/lib/schedule'
import { applyBRLMask, formatValueToCents } from '@/lib/utils'

/**
 * Asks the real amount and due date of a variable bill (power, water: no fixed day), prefilled
 * with the estimate and the expected date. With `markPaid` it also marks the month as paid in the
 * same request.
 */
export function ConfirmAmountDialog({
  open,
  onOpenChange,
  fixedExpenseId,
  number,
  name,
  dueDate,
  estimate,
  markPaid = false,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  fixedExpenseId: string
  number: number
  name: string
  dueDate: string
  estimate: number
  markPaid?: boolean
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [value, setValue] = useState(() => centsToInput(estimate))
  const [date, setDate] = useState(() => fromIsoDate(dueDate))
  const [error, setError] = useState<string | null>(null)
  const { mutate, isPending } = useUpdateFixedExpenseInstallment()
  const inputId = `confirm-amount-${fixedExpenseId}-${number}`

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const cents = formatValueToCents(value)
    if (cents === null || cents <= 0) {
      setError('Informe um valor válido')
      return
    }
    if (!date) {
      setError('Informe a data de vencimento')
      return
    }
    const newDueDate = toIsoDate(date)
    mutate(
      {
        id: fixedExpenseId,
        number,
        amount: cents,
        ...(newDueDate !== dueDate && { dueDate: newDueDate }),
        ...(markPaid && { paid: true }),
      },
      { onSuccess: () => onOpenChange(false) },
    )
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      onOpenChangeComplete={isOpen => {
        if (isOpen) return
        setValue(centsToInput(estimate))
        setDate(fromIsoDate(dueDate))
        setError(null)
      }}
    >
      <DialogContent className="sm:max-w-sm" initialFocus={inputRef}>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>Valor real - {name}</DialogTitle>
            <DialogDescription>
              O valor e a data estavam previstos; informe os da conta para atualizar as estimativas
              dos próximos meses.
            </DialogDescription>
          </DialogHeader>

          <Field data-invalid={!!error} className="gap-1">
            <FieldLabel htmlFor={inputId}>Valor da conta</FieldLabel>
            <InputGroup>
              <InputGroupAddon>
                <InputGroupText>R$</InputGroupText>
              </InputGroupAddon>
              <InputGroupInput
                ref={inputRef}
                id={inputId}
                inputMode="numeric"
                value={value}
                disabled={isPending}
                aria-invalid={!!error}
                onChange={event => {
                  setValue(applyBRLMask(event.target.value))
                  setError(null)
                }}
              />
            </InputGroup>
            <FieldDescription>Estimativa: R$ {centsToInput(estimate)}</FieldDescription>
            {error && <FieldError>{error}</FieldError>}
          </Field>

          <Field className="gap-1">
            <FieldLabel>Vencimento</FieldLabel>
            <DatePickerInput
              aria-label="Vencimento da conta"
              value={date}
              disabled={isPending}
              onChange={next => {
                setDate(next)
                setError(null)
              }}
            />
          </Field>

          <DialogFooter>
            <DialogClose render={<Button type="button" variant="outline" disabled={isPending} />}>
              Cancelar
            </DialogClose>
            <Button type="submit" disabled={isPending}>
              {isPending ? (
                <Loader className="size-4 animate-spin" />
              ) : (
                <Check className="size-4" />
              )}
              {markPaid ? 'Confirmar e marcar como paga' : 'Confirmar valor'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
