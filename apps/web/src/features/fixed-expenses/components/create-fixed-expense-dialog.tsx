import { Loader, Plus } from 'lucide-react'
import { type ReactElement, useState } from 'react'
import { Controller, useWatch } from 'react-hook-form'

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
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { InputGroup, InputGroupInput } from '@/components/ui/input-group'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  resolveFirstDueDate,
  useCreateFixedExpenseForm,
} from '@/features/fixed-expenses/hooks/use-create-fixed-expense-form'
import { EXPENSE_TYPES } from '@/features/fixed-expenses/lib/expense-type'
import { lastInstallmentDate, MAX_INSTALLMENTS } from '@/features/fixed-expenses/lib/schedule'
import { useMembers } from '@/features/member/hooks'

/** Empty numeric inputs mean "not informed" instead of NaN. */
const optionalNumber = (value: string) => (value === '' ? undefined : Number(value))

const DUE_DAY_ITEMS = Array.from({ length: 31 }, (_, i) => ({
  value: i + 1,
  label: `Dia ${i + 1}`,
}))

function SchedulePreview({
  recurring,
  firstDueDate,
  dueDay,
  installmentsCount,
  paidInstallments,
}: {
  recurring: boolean
  firstDueDate: Date | null
  dueDay?: number
  installmentsCount?: number
  paidInstallments?: number
}) {
  if (!firstDueDate || !dueDay) return null
  const first = firstDueDate.toLocaleDateString('pt-BR')

  if (recurring) {
    return (
      <FieldDescription>
        Começa em {first} · repete todo dia {dueDay}, sem data de término
      </FieldDescription>
    )
  }
  if (!installmentsCount || installmentsCount < 1 || installmentsCount > MAX_INSTALLMENTS) {
    return null
  }
  const last = lastInstallmentDate(firstDueDate, dueDay, installmentsCount)
  const paid = paidInstallments ?? 0
  return (
    <FieldDescription>
      1ª parcela: {first} · última: {last.toLocaleDateString('pt-BR')}
      {paid > 0 && ` · ${paid} marcada(s) como paga(s)`}
    </FieldDescription>
  )
}

export function CreateFixedExpenseDialog({ children }: { children: ReactElement }) {
  const [open, setOpen] = useState(false)
  const {
    data: { members },
  } = useMembers()
  const memberItems = members.map(member => ({ value: member.id, label: member.name }))
  const { form, isPending, onSubmit } = useCreateFixedExpenseForm({
    onCreated: () => setOpen(false),
  })
  const {
    control,
    register,
    setValue,
    getValues,
    formState: { errors },
  } = form
  const [type, startMode, firstDueDate, dueDay, installmentsCount, paidInstallments] = useWatch({
    control,
    name: ['type', 'startMode', 'firstDueDate', 'dueDay', 'installmentsCount', 'paidInstallments'],
  })
  const recurring = type === 'recurring-fixed' || type === 'recurring-variable'
  const variable = type === 'recurring-variable'
  const byDate = startMode === 'date'
  const resolvedFirst = resolveFirstDueDate({
    type,
    startMode,
    firstDueDate,
    dueDay,
    paidInstallments,
  })

  function toggleStartMode() {
    setValue('startMode', byDate ? 'auto' : 'date')
  }

  return (
    <Dialog onOpenChangeComplete={open => !open && form.reset()} open={open} onOpenChange={setOpen}>
      <DialogTrigger render={children} />

      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>Nova despesa fixa</DialogTitle>
            <DialogDescription>
              Pagamentos fora do cartão. Escolha o tipo para ver os campos; você ajusta o valor de
              cada mês depois.
            </DialogDescription>
          </DialogHeader>

          <FieldGroup>
            <div className="flex flex-col gap-2">
              <span id="fixed-expense-type-label" className="text-sm font-medium">
                Tipo
              </span>
              <Controller
                name="type"
                control={control}
                render={({ field }) => (
                  <RadioGroup
                    aria-labelledby="fixed-expense-type-label"
                    aria-describedby={errors.type ? 'fixed-expense-type-error' : undefined}
                    aria-invalid={!!errors.type}
                    disabled={isPending}
                    value={field.value ?? null}
                    onValueChange={value => {
                      field.onChange(value)
                      // Variable bills have no fixed day: they always start from a date
                      setValue('startMode', value === 'recurring-variable' ? 'date' : 'auto')
                    }}
                    className="gap-2"
                  >
                    {EXPENSE_TYPES.map(option => (
                      <label
                        key={option.value}
                        htmlFor={`fixed-expense-type-${option.value}`}
                        className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors hover:bg-muted/50 has-data-checked:border-primary has-data-checked:bg-primary/5 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring/50"
                      >
                        <RadioGroupItem
                          id={`fixed-expense-type-${option.value}`}
                          value={option.value}
                          className="mt-0.5"
                        />
                        <span className="flex flex-col gap-0.5">
                          <span className="text-sm font-medium">{option.label}</span>
                          <span className="text-xs text-muted-foreground">
                            {option.description} Ex.: {option.examples}.
                          </span>
                        </span>
                      </label>
                    ))}
                  </RadioGroup>
                )}
              />
              {errors.type && (
                <FieldError id="fixed-expense-type-error">{errors.type.message}</FieldError>
              )}
            </div>

            {type && (
              <>
                <Field data-invalid={!!errors.name} className="gap-1">
                  <FieldLabel htmlFor="fixed-expense-name">Nome</FieldLabel>
                  <InputGroup>
                    <InputGroupInput
                      id="fixed-expense-name"
                      disabled={isPending}
                      aria-invalid={!!errors.name}
                      placeholder={
                        variable ? 'Energia' : recurring ? 'Internet' : 'Financiamento do carro'
                      }
                      {...register('name')}
                    />
                  </InputGroup>
                  {errors.name && <FieldError>{errors.name.message}</FieldError>}
                </Field>

                <Field data-invalid={!!errors.memberId} className="gap-1">
                  <FieldLabel>Membro</FieldLabel>
                  <Controller
                    name="memberId"
                    control={control}
                    render={({ field }) => (
                      <Select
                        items={memberItems}
                        disabled={isPending}
                        value={field.value || null}
                        onValueChange={value => field.onChange(value ?? '')}
                      >
                        <SelectTrigger aria-invalid={!!errors.memberId} aria-label="Membro">
                          <SelectValue placeholder="Selecione o membro" />
                        </SelectTrigger>
                        <SelectContent alignItemWithTrigger={false}>
                          <SelectGroup>
                            {members.map(member => (
                              <SelectItem key={member.id} value={member.id}>
                                {member.name}
                              </SelectItem>
                            ))}
                          </SelectGroup>
                        </SelectContent>
                      </Select>
                    )}
                  />
                  {errors.memberId && <FieldError>{errors.memberId.message}</FieldError>}
                </Field>

                {variable ? (
                  <Field data-invalid={!!errors.firstDueDate} className="gap-1">
                    <FieldLabel>Data da próxima conta</FieldLabel>
                    <Controller
                      name="firstDueDate"
                      control={control}
                      render={({ field }) => (
                        <DatePickerInput
                          value={field.value ?? undefined}
                          disabled={isPending}
                          aria-invalid={!!errors.firstDueDate}
                          aria-label="Data da próxima conta"
                          onChange={date => {
                            field.onChange(date)
                            // Only a reference: later months are expected around the same day
                            if (date) setValue('dueDay', date.getDate(), { shouldValidate: true })
                          }}
                        />
                      )}
                    />
                    <FieldDescription>
                      {dueDay
                        ? `As próximas ficam previstas por volta do dia ${dueDay}; `
                        : 'As próximas ficam previstas por volta do mesmo dia; '}
                      você ajusta a data e o valor quando cada conta chegar.
                    </FieldDescription>
                    {errors.firstDueDate && <FieldError>{errors.firstDueDate.message}</FieldError>}
                  </Field>
                ) : (
                  <>
                    <div className="grid grid-cols-2 gap-4">
                      <Field data-invalid={!!errors.dueDay} className="gap-1">
                        <FieldLabel>Vence todo dia</FieldLabel>
                        <Controller
                          name="dueDay"
                          control={control}
                          render={({ field }) => (
                            <Select
                              items={DUE_DAY_ITEMS}
                              disabled={isPending}
                              value={field.value ?? null}
                              onValueChange={value => field.onChange(value ?? undefined)}
                            >
                              <SelectTrigger
                                ref={field.ref}
                                onBlur={field.onBlur}
                                aria-invalid={!!errors.dueDay}
                                aria-label="Dia do vencimento"
                              >
                                <SelectValue placeholder="Dia" />
                              </SelectTrigger>
                              <SelectContent alignItemWithTrigger={false} className="max-h-64">
                                <SelectGroup>
                                  {DUE_DAY_ITEMS.map(item => (
                                    <SelectItem key={item.value} value={item.value}>
                                      {item.label}
                                    </SelectItem>
                                  ))}
                                </SelectGroup>
                              </SelectContent>
                            </Select>
                          )}
                        />
                        {errors.dueDay && <FieldError>{errors.dueDay.message}</FieldError>}
                      </Field>

                      {!recurring && (
                        <Field data-invalid={!!errors.installmentsCount} className="gap-1">
                          <FieldLabel htmlFor="fixed-expense-installments">
                            Total de parcelas
                          </FieldLabel>
                          <InputGroup>
                            <InputGroupInput
                              id="fixed-expense-installments"
                              type="number"
                              inputMode="numeric"
                              min={1}
                              max={MAX_INSTALLMENTS}
                              disabled={isPending}
                              aria-invalid={!!errors.installmentsCount}
                              placeholder="37"
                              {...register('installmentsCount', { setValueAs: optionalNumber })}
                            />
                          </InputGroup>
                          {errors.installmentsCount && (
                            <FieldError>{errors.installmentsCount.message}</FieldError>
                          )}
                        </Field>
                      )}
                    </div>

                    {byDate ? (
                      <Field data-invalid={!!errors.firstDueDate} className="gap-1">
                        <FieldLabel>{recurring ? 'Começou em' : 'Data da 1ª parcela'}</FieldLabel>
                        <Controller
                          name="firstDueDate"
                          control={control}
                          render={({ field }) => (
                            <DatePickerInput
                              value={field.value ?? undefined}
                              disabled={isPending}
                              aria-invalid={!!errors.firstDueDate}
                              aria-label={recurring ? 'Começou em' : 'Data da 1ª parcela'}
                              onChange={date => {
                                field.onChange(date)
                                // The due day follows the chosen date unless the user picked one
                                if (date && !getValues('dueDay')) {
                                  setValue('dueDay', date.getDate(), { shouldValidate: true })
                                }
                              }}
                            />
                          )}
                        />
                        {errors.firstDueDate && (
                          <FieldError>{errors.firstDueDate.message}</FieldError>
                        )}
                      </Field>
                    ) : (
                      !recurring && (
                        <Field data-invalid={!!errors.paidInstallments} className="gap-1">
                          <FieldLabel htmlFor="fixed-expense-paid">
                            Quantas já foram pagas?
                          </FieldLabel>
                          <InputGroup>
                            <InputGroupInput
                              id="fixed-expense-paid"
                              type="number"
                              inputMode="numeric"
                              min={0}
                              max={installmentsCount ?? MAX_INSTALLMENTS}
                              disabled={isPending}
                              aria-invalid={!!errors.paidInstallments}
                              placeholder="0"
                              {...register('paidInstallments', { setValueAs: optionalNumber })}
                            />
                          </InputGroup>
                          {errors.paidInstallments && (
                            <FieldError>{errors.paidInstallments.message}</FieldError>
                          )}
                        </Field>
                      )
                    )}

                    <div className="flex flex-col gap-1">
                      <SchedulePreview
                        recurring={recurring}
                        firstDueDate={resolvedFirst}
                        dueDay={dueDay}
                        installmentsCount={installmentsCount}
                        paidInstallments={byDate ? 0 : paidInstallments}
                      />
                      <Button
                        type="button"
                        variant="link"
                        size="sm"
                        disabled={isPending}
                        onClick={toggleStartMode}
                        className="h-auto self-start p-0 text-xs"
                      >
                        {byDate
                          ? recurring
                            ? 'Começar no próximo vencimento'
                            : 'Informar quantas já foram pagas'
                          : recurring
                            ? 'Começou antes? Informar data de início'
                            : 'Informar data exata da 1ª parcela'}
                      </Button>
                    </div>
                  </>
                )}

                <Field data-invalid={!!errors.amount} className="gap-1">
                  <FieldLabel htmlFor="fixed-expense-amount">
                    {variable
                      ? 'Valor aproximado'
                      : recurring
                        ? 'Valor mensal'
                        : 'Valor da parcela'}
                  </FieldLabel>
                  <CurrencyInput
                    id="fixed-expense-amount"
                    disabled={isPending}
                    aria-invalid={!!errors.amount}
                    {...register('amount')}
                  />
                  <FieldDescription>
                    {variable
                      ? 'Usado como estimativa de todos os meses até você informar o valor real de cada conta.'
                      : recurring
                        ? 'Repete todo mês; se o preço mudar, edite o mês e ele vale dali em diante.'
                        : 'Parcelas seguintes começam estimadas com esse valor; ajuste quando souber o real.'}
                  </FieldDescription>
                  {errors.amount && <FieldError>{errors.amount.message}</FieldError>}
                </Field>
              </>
            )}
          </FieldGroup>

          <DialogFooter>
            <DialogClose render={<Button type="button" disabled={isPending} variant="outline" />}>
              Cancelar
            </DialogClose>
            <Button type="submit" disabled={isPending}>
              {isPending ? <Loader className="size-4 animate-spin" /> : <Plus className="size-4" />}
              {isPending ? 'Salvando...' : 'Criar despesa'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
