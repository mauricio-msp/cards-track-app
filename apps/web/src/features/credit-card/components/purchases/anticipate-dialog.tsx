import { Loader, Zap } from 'lucide-react'
import React from 'react'

import { Button } from '@/components/ui/button'
import {
  Dialog,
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
import { computeAnticipationDiscount } from '@/features/credit-card/lib/anticipation-discount'
import { applyBRLMask, formatPrice } from '@/lib/utils'

type AnticipateDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  description: string
  installments: number
  /** Sum of the selected installments at full value (cents). */
  fullAmount: number
  isLoading: boolean
  /** paidAmount undefined = anticipate at full value. */
  onConfirm: (paidAmount: number | undefined) => void
  /** Element to focus on close (the menu item that opened it no longer exists). */
  returnFocusRef?: React.RefObject<HTMLElement | null>
}

export function AnticipateDialog({
  open,
  onOpenChange,
  description,
  installments,
  fullAmount,
  isLoading,
  onConfirm,
  returnFocusRef,
}: AnticipateDialogProps) {
  const inputRef = React.useRef<HTMLInputElement>(null)
  const [paidInput, setPaidInput] = React.useState('')
  // Validation errors show only after blur/submit: the BRL mask turns the first digit
  // into "0,01", which would otherwise flag (and announce) an error mid-typing.
  const [touched, setTouched] = React.useState(false)

  // Start clean on every open - the parent may close the dialog directly on success.
  const [prevOpen, setPrevOpen] = React.useState(open)
  if (open !== prevOpen) {
    setPrevOpen(open)
    if (open) {
      setPaidInput('')
      setTouched(false)
    }
  }

  // After a failed request the input was disabled (and lost focus); give it back.
  const [prevLoading, setPrevLoading] = React.useState(isLoading)
  if (isLoading !== prevLoading) setPrevLoading(isLoading)
  React.useEffect(() => {
    if (open && !prevLoading) inputRef.current?.focus()
  }, [open, prevLoading])

  const { paidAmount, discount, error } = computeAnticipationDiscount(
    fullAmount,
    paidInput,
    installments,
  )
  const showError = !!error && touched

  function handleOpenChange(next: boolean) {
    // Do not dismiss (Esc / outside click / X) while the request is in flight.
    if (!next && isLoading) return
    onOpenChange(next)
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setTouched(true)
    if (error) return
    onConfirm(paidAmount)
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        className="sm:max-w-md"
        // Focus a stable element when the trigger unmounts; default behavior otherwise
        finalFocus={() => returnFocusRef?.current ?? true}
      >
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Zap className="size-4" />
              Antecipar parcelas
            </DialogTitle>
            <DialogDescription>
              As parcelas serão consolidadas na fatura atual. Você poderá desfazer enquanto ela
              estiver aberta.
            </DialogDescription>
          </DialogHeader>

          <div className="rounded-md border bg-muted/50 px-3 py-2 text-sm">
            <p className="font-medium">{description}</p>
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>{installments}x parcela(s)</span>
              <span className="tabular-nums">Valor cheio: {formatPrice(fullAmount / 100)}</span>
            </div>
          </div>

          <Field data-invalid={showError || undefined} className="gap-1">
            <FieldLabel htmlFor="anticipate-paid-amount">Valor pago (opcional)</FieldLabel>
            <InputGroup>
              <InputGroupAddon>
                <InputGroupText>R$</InputGroupText>
              </InputGroupAddon>
              <InputGroupInput
                ref={inputRef}
                id="anticipate-paid-amount"
                autoFocus
                inputMode="numeric"
                placeholder={applyBRLMask(String(fullAmount))}
                value={paidInput}
                disabled={isLoading}
                aria-invalid={showError || undefined}
                aria-describedby={
                  showError
                    ? 'anticipate-paid-amount-hint anticipate-paid-amount-error'
                    : 'anticipate-paid-amount-hint'
                }
                onChange={e => setPaidInput(applyBRLMask(e.target.value))}
                onBlur={() => setTouched(paidInput.length > 0)}
              />
            </InputGroup>
            {/* Always mounted so the polite live region announces reliably. */}
            <FieldDescription id="anticipate-paid-amount-hint" aria-live="polite">
              {!error && discount > 0
                ? `Desconto de ${formatPrice(discount / 100)}`
                : 'Preencha se o banco deu desconto. Em branco, antecipa pelo valor cheio.'}
            </FieldDescription>
            {showError && <FieldError id="anticipate-paid-amount-error">{error}</FieldError>}
          </Field>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isLoading}
              onClick={() => handleOpenChange(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={isLoading}>
              {isLoading ? <Loader className="animate-spin" /> : <Zap />}
              Antecipar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
