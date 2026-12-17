import { Check, Loader, PencilLine, X } from 'lucide-react'
import { type FormEvent, useState } from 'react'

import { Button } from '@/components/ui/button'
import { HiddenValue } from '@/components/ui/hidden-value'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from '@/components/ui/input-group'
import { useUpdateFixedExpenseInstallment } from '@/features/fixed-expenses/hooks/use-fixed-expense-mutations'
import { centsToInput } from '@/features/fixed-expenses/lib/schedule'
import { applyBRLMask, formatPrice, formatValueToCents } from '@/lib/utils'

export function InstallmentAmountCell({
  fixedExpenseId,
  number,
  amount,
  itemLabel = `parcela ${number}`,
}: {
  fixedExpenseId: string
  number: number
  amount: number
  /** How the row is named in labels: "parcela 3" or, for recurring bills, "conta de Mar/27" */
  itemLabel?: string
}) {
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState('')
  const [error, setError] = useState<string | null>(null)
  const { mutate, isPending } = useUpdateFixedExpenseInstallment()

  function startEditing() {
    setValue(centsToInput(amount))
    setError(null)
    setEditing(true)
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const cents = formatValueToCents(value)
    if (cents === null || cents <= 0) {
      setError('Informe um valor válido')
      return
    }
    mutate({ id: fixedExpenseId, number, amount: cents }, { onSuccess: () => setEditing(false) })
  }

  if (!editing) {
    return (
      <div className="flex items-center justify-end gap-1">
        <span className="font-medium tabular-nums">
          <HiddenValue placeholder="****">{formatPrice(amount / 100)}</HiddenValue>
        </span>
        <Button
          size="icon-xs"
          variant="ghost"
          onClick={startEditing}
          aria-label={`Editar valor da ${itemLabel}`}
        >
          <PencilLine />
        </Button>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col items-end gap-1">
      <div className="flex items-center gap-1">
        <InputGroup className="w-36">
          <InputGroupAddon>
            <InputGroupText>R$</InputGroupText>
          </InputGroupAddon>
          <InputGroupInput
            autoFocus
            inputMode="numeric"
            value={value}
            disabled={isPending}
            aria-label={`Valor da ${itemLabel}`}
            aria-invalid={!!error}
            onChange={event => {
              setValue(applyBRLMask(event.target.value))
              setError(null)
            }}
            onKeyDown={event => {
              if (event.key === 'Escape') setEditing(false)
            }}
          />
        </InputGroup>
        <Button type="submit" size="icon-xs" disabled={isPending} aria-label="Salvar valor">
          {isPending ? <Loader className="animate-spin" /> : <Check />}
        </Button>
        <Button
          type="button"
          size="icon-xs"
          variant="ghost"
          disabled={isPending}
          onClick={() => setEditing(false)}
          aria-label="Cancelar edição"
        >
          <X />
        </Button>
      </div>
      {error && (
        <span role="alert" className="text-xs text-destructive">
          {error}
        </span>
      )}
    </form>
  )
}
