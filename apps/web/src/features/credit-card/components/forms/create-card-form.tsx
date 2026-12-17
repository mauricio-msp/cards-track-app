import { Loader, Plus } from 'lucide-react'
import type { ReactElement } from 'react'
import { Controller } from 'react-hook-form'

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
import { InputGroup, InputGroupInput } from '@/components/ui/input-group'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { ClosingOffsetDaysInput } from '@/features/credit-card/components/closing-offset-days-input'
import { useCreateCardForm } from '@/features/credit-card/hooks'
import { ANTICIPATION_MODE_ITEMS } from '@/features/credit-card/lib/anticipation-modes'
import { creditCards } from '@/helpers/credit-cards'

const SORTED_CREDIT_CARDS = [...creditCards].sort((a, b) => a.name.localeCompare(b.name))

/** value → label (icon + name) shown in the trigger */
const CARD_NAME_ITEMS = Object.fromEntries(
  SORTED_CREDIT_CARDS.map(c => [
    c.name.toLowerCase(),
    <span key={c.name} className="flex items-center gap-2">
      {c.icon({})}
      {c.name}
    </span>,
  ]),
)

export function CreateCardForm({ children }: { children: ReactElement }) {
  const { form, isPending, onSubmit } = useCreateCardForm()
  const {
    control,
    register,
    formState: { errors },
  } = form

  const { onChange: onLimitChange, ...limitRegister } = register('limit')

  return (
    <Dialog onOpenChangeComplete={open => !open && form.reset()}>
      <DialogTrigger render={children} />

      <DialogContent className="sm:max-w-md">
        <form onSubmit={onSubmit} className="flex flex-1 flex-col justify-end gap-4">
          <DialogHeader>
            <DialogTitle>Adicionar cartão de crédito</DialogTitle>
            <DialogDescription>
              Adicione um novo cartão de crédito para rastrear limites, despesas e parcelamentos.
            </DialogDescription>
          </DialogHeader>

          <FieldGroup>
            <Field data-invalid={!!errors.name}>
              <FieldLabel>Cartão de Crédito</FieldLabel>
              <Controller
                name="name"
                control={control}
                render={({ field }) => (
                  <Select
                    items={CARD_NAME_ITEMS}
                    disabled={isPending}
                    value={field.value || null}
                    onValueChange={value => field.onChange(value ?? '')}
                  >
                    <SelectTrigger aria-invalid={!!errors.name}>
                      <SelectValue placeholder="Selecione um cartão de crédito" />
                    </SelectTrigger>
                    <SelectContent alignItemWithTrigger={false}>
                      <SelectGroup>
                        {SORTED_CREDIT_CARDS.map(c => (
                          <SelectItem key={c.name} value={c.name.toLowerCase()}>
                            {c.icon({})}
                            {c.name}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                )}
              />
              {errors.name && <FieldError>{errors.name.message}</FieldError>}
            </Field>

            <Field data-invalid={!!errors.limit}>
              <FieldLabel htmlFor="limit">Limite de crédito</FieldLabel>
              <CurrencyInput
                id="limit"
                disabled={isPending}
                aria-invalid={!!errors.limit}
                onChange={onLimitChange}
                {...limitRegister}
              />
              {errors.limit && <FieldError>{errors.limit.message}</FieldError>}
            </Field>

            <div className="flex gap-4">
              <ClosingOffsetDaysInput
                disabled={isPending}
                error={errors.closingOffsetDays?.message}
                {...register('closingOffsetDays', { valueAsNumber: true })}
              />

              <Field data-invalid={!!errors.dueDay} className="flex-1">
                <FieldLabel htmlFor="dueDay">Dia de vencimento</FieldLabel>
                <InputGroup>
                  <InputGroupInput
                    id="dueDay"
                    disabled={isPending}
                    placeholder="10"
                    aria-invalid={!!errors.dueDay}
                    {...register('dueDay', { valueAsNumber: true })}
                  />
                </InputGroup>
                {errors.dueDay && <FieldError>{errors.dueDay.message}</FieldError>}
              </Field>
            </div>

            <Field data-invalid={!!errors.anticipationMode}>
              <FieldLabel>Modo de antecipação</FieldLabel>
              <Controller
                name="anticipationMode"
                control={control}
                render={({ field }) => (
                  <Select
                    items={ANTICIPATION_MODE_ITEMS}
                    disabled={isPending}
                    value={field.value}
                    onValueChange={field.onChange}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Selecione o modo" />
                    </SelectTrigger>
                    <SelectContent alignItemWithTrigger={false}>
                      <SelectGroup>
                        {ANTICIPATION_MODE_ITEMS.map(item => (
                          <SelectItem key={item.value} value={item.value}>
                            {item.label}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                )}
              />
              <p className="text-xs text-muted-foreground">
                Como o banco trata a antecipação: pular os próximos meses ou remover as últimas
                parcelas.
              </p>
            </Field>
          </FieldGroup>

          <DialogFooter>
            <DialogClose render={<Button disabled={isPending} variant="outline" />}>
              Cancelar
            </DialogClose>
            <Button type="submit" className="cursor-pointer" disabled={isPending}>
              {isPending ? <Loader className="size-4 animate-spin" /> : <Plus className="size-4" />}
              {isPending ? 'Criando cartão...' : 'Criar cartão'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
