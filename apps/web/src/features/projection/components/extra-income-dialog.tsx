import { Loader, Save } from 'lucide-react'
import { type FormEvent, type ReactElement, useState } from 'react'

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
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { fromIsoDate, toIsoDate } from '@/features/fixed-expenses/lib/schedule'
import {
  EXTRA_INCOME_KINDS,
  EXTRA_INCOME_LABELS,
  type ExtraIncome,
  type ExtraIncomeKind,
  type Salary,
} from '@/features/projection/api/schemas'
import { MonthYearFields } from '@/features/projection/components/month-year-fields'
import {
  useCreateExtraIncome,
  useIncome,
  useUpdateExtraIncome,
  useVacationEstimate,
} from '@/features/projection/hooks/use-income'
import {
  type MonthRef,
  suggestExtraIncome,
  type ThirteenthInstallment,
  thirteenthInstallmentOf,
} from '@/features/projection/lib/income'
import { MONTHS } from '@/helpers/months'
import { applyBRLMask, formatPrice, formatValueToCents } from '@/lib/utils'

type Entry = MonthRef & { amount: string }

const centsToInput = (cents: number) => applyBRLMask(String(cents))

/** Select value for "no explicit day" (Radix Select forbids an empty-string item value) */
const DEFAULT_DAY = 'default'
const DAYS_OF_MONTH = Array.from({ length: 31 }, (_, i) => String(i + 1))
const RECEIVED_DAY_ITEMS: Record<string, string> = {
  [DEFAULT_DAY]: 'Padrão',
  ...Object.fromEntries(DAYS_OF_MONTH.map(day => [day, `Dia ${day}`])),
}

const INSTALLMENT_ITEMS: { value: ThirteenthInstallment; label: string }[] = [
  { value: 1, label: '1ª parcela (metade, sem descontos)' },
  { value: 2, label: '2ª parcela (metade - INSS - IRRF)' },
]

const MAX_VACATION_DAYS = 30
const DAY_MS = 24 * 60 * 60 * 1000

/** Inclusive days of a period, or null while incomplete/invalid. */
function periodDays(startDate: string, endDate: string): number | null {
  if (!startDate || !endDate) return null
  const days = (Date.parse(endDate) - Date.parse(startDate)) / DAY_MS + 1
  return Number.isFinite(days) && days >= 1 ? days : null
}

/** 13º: 1st comes with the salary (blank), 2nd on day 20; others on day 15. */
function defaultReceivedDay(kind: ExtraIncomeKind, installment: ThirteenthInstallment) {
  if (kind === 'thirteenth') return installment === 1 ? '' : '20'
  return kind === 'vacation' ? '' : '15'
}

function entriesFor(
  kind: ExtraIncomeKind,
  ref: MonthRef,
  salaries: Salary[],
  installment: ThirteenthInstallment,
  typed?: string,
) {
  const suggested = suggestExtraIncome(kind, ref, salaries, installment)
  if (suggested.length > 0) {
    return suggested.map(s => ({ month: s.month, year: s.year, amount: centsToInput(s.amount) }))
  }
  // No suggestion (FGTS, other): keep what the user typed when only the period changes
  return [{ ...ref, amount: typed ?? '' }]
}

function ExtraIncomeContent({ extra, onDone }: { extra?: ExtraIncome; onDone: () => void }) {
  const now = new Date()
  const {
    data: { salaries },
  } = useIncome()
  const createExtras = useCreateExtraIncome()
  const updateExtra = useUpdateExtraIncome()

  const initialRef = extra
    ? { month: extra.month, year: extra.year }
    : { month: 10, year: now.getFullYear() } // 13º 1st installment: November
  const [kind, setKind] = useState<ExtraIncomeKind>(extra?.kind ?? 'thirteenth')
  const [period, setPeriod] = useState<MonthRef>(initialRef)
  const [installment, setInstallment] = useState<ThirteenthInstallment>(
    extra ? thirteenthInstallmentOf(extra.month) : 1,
  )
  const [entries, setEntries] = useState<Entry[]>(() =>
    extra
      ? [{ ...initialRef, amount: centsToInput(extra.amount) }]
      : entriesFor('thirteenth', initialRef, salaries, 1),
  )
  const [description, setDescription] = useState(extra?.description ?? '')
  // '' = default day (13º 1st with the salary, 2nd on day 20, others on day 15)
  const [receivedDay, setReceivedDay] = useState(
    extra?.receivedDay ? String(extra.receivedDay) : defaultReceivedDay('thirteenth', 1),
  )
  const [vacation, setVacation] = useState({
    startDate: extra?.startDate ?? '',
    endDate: extra?.endDate ?? '',
  })
  // The api estimate fills the amount until the user types the real receipt value
  const [amountTouched, setAmountTouched] = useState(!!extra)
  const [error, setError] = useState<string | null>(null)

  const isPending = createExtras.isPending || updateExtra.isPending
  const isThirteenth = kind === 'thirteenth'
  const isVacation = kind === 'vacation'
  const days = periodDays(vacation.startDate, vacation.endDate)
  const periodError =
    isVacation && vacation.startDate && vacation.endDate
      ? days === null
        ? 'O fim das férias deve ser após o início'
        : days > MAX_VACATION_DAYS
          ? 'Férias de no máximo 30 dias por período'
          : null
      : null
  const validPeriod = isVacation && days !== null && !periodError ? vacation : null
  const estimate = useVacationEstimate(validPeriod)
  const entriesView =
    isVacation && !amountTouched && estimate.data
      ? [{ ...period, amount: centsToInput(estimate.data.net) }]
      : entries

  function changeKind(next: ExtraIncomeKind) {
    setKind(next)
    setReceivedDay(defaultReceivedDay(next, installment))
    setAmountTouched(false)
    const ref =
      next === 'thirteenth' ? { month: installment === 1 ? 10 : 11, year: period.year } : period
    setPeriod(ref)
    setEntries(entriesFor(next, ref, salaries, installment))
    setError(null)
  }

  /** Suggests the installment month (Nov/Dec) and amount; both stay editable. */
  function changeInstallment(next: ThirteenthInstallment) {
    const ref = { month: next === 1 ? 10 : 11, year: period.year }
    setInstallment(next)
    setReceivedDay(defaultReceivedDay(kind, next))
    setPeriod(ref)
    setEntries(entriesFor(kind, ref, salaries, next))
    setError(null)
  }

  function changePeriod(ref: MonthRef) {
    setPeriod(ref)
    setError(null)
    if (extra) {
      setEntries(current => current.map(e => ({ ...e, ...ref })))
      return
    }
    setEntries(current => entriesFor(kind, ref, salaries, installment, current[0]?.amount))
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (isVacation && !validPeriod) {
      setError(periodError ?? 'Informe o início e o fim das férias')
      return
    }
    const parsed = entriesView.map(entry => ({
      month: entry.month,
      year: entry.year,
      amount: formatValueToCents(entry.amount),
    }))
    if (parsed.some(entry => entry.amount === null || entry.amount <= 0)) {
      setError('Informe um valor válido')
      return
    }
    const valid = parsed as (MonthRef & { amount: number })[]
    const descriptionValue =
      description.trim() || (isThirteenth ? `13º - ${installment}ª parcela` : null)

    // Errors are toasted by the hooks; keep the dialog open for a retry
    try {
      if (isVacation && validPeriod) {
        // The api derives the payment month (2 days before the start)
        const entry = { amount: valid[0].amount, ...validPeriod }
        if (extra) {
          await updateExtra.mutateAsync({
            id: extra.id,
            kind,
            description: descriptionValue,
            ...entry,
          })
        } else {
          await createExtras.mutateAsync({
            kind,
            description: descriptionValue,
            entries: [entry],
          })
        }
      } else if (extra) {
        await updateExtra.mutateAsync({
          id: extra.id,
          kind,
          ...valid[0],
          receivedDay: receivedDay ? Number(receivedDay) : null,
          description: descriptionValue,
        })
      } else {
        await createExtras.mutateAsync({
          kind,
          description: descriptionValue,
          entries: valid.map(entry => ({
            ...entry,
            receivedDay: receivedDay ? Number(receivedDay) : null,
          })),
        })
      }
      onDone()
    } catch {
      // already reported
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <DialogHeader>
        <DialogTitle>{extra ? 'Editar renda extra' : 'Adicionar renda extra'}</DialogTitle>
        <DialogDescription>
          Valores sugeridos já descontam INSS e IRRF quando aplicável; ajuste com o valor real.
        </DialogDescription>
      </DialogHeader>

      <FieldGroup>
        <Field className="gap-1">
          <FieldLabel>Tipo</FieldLabel>
          <Select
            items={EXTRA_INCOME_LABELS}
            disabled={isPending || !!extra}
            value={kind}
            onValueChange={value => value && changeKind(value as ExtraIncomeKind)}
          >
            <SelectTrigger aria-label="Tipo de renda extra">
              <SelectValue />
            </SelectTrigger>
            <SelectContent alignItemWithTrigger={false}>
              <SelectGroup>
                {EXTRA_INCOME_KINDS.map(value => (
                  <SelectItem key={value} value={value}>
                    {EXTRA_INCOME_LABELS[value]}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>

        {isThirteenth && (
          <Field className="gap-1">
            <FieldLabel>Parcela</FieldLabel>
            <Select
              items={INSTALLMENT_ITEMS}
              disabled={isPending}
              value={installment}
              onValueChange={value => value && changeInstallment(value)}
            >
              <SelectTrigger aria-label="Parcela do 13º">
                <SelectValue />
              </SelectTrigger>
              <SelectContent alignItemWithTrigger={false}>
                <SelectGroup>
                  {INSTALLMENT_ITEMS.map(item => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
            <FieldDescription>
              Lance uma parcela por vez; a 2ª pode ser registrada quando o valor real cair.
            </FieldDescription>
          </Field>
        )}

        {isVacation ? (
          <Field data-invalid={!!periodError} className="gap-1">
            <FieldLabel id="vacation-period-label">Período das férias</FieldLabel>
            <div className="grid grid-cols-2 gap-2">
              <DatePickerInput
                aria-label="Início das férias"
                placeholder="Início"
                value={fromIsoDate(vacation.startDate)}
                disabled={isPending}
                aria-invalid={!!periodError}
                onChange={date => {
                  setVacation(current => ({ ...current, startDate: date ? toIsoDate(date) : '' }))
                  setError(null)
                }}
              />
              <DatePickerInput
                aria-label="Fim das férias"
                placeholder="Fim"
                value={fromIsoDate(vacation.endDate)}
                defaultMonth={fromIsoDate(vacation.startDate)}
                disabledDays={
                  vacation.startDate
                    ? { before: fromIsoDate(vacation.startDate) as Date }
                    : undefined
                }
                disabled={isPending}
                aria-invalid={!!periodError}
                onChange={date => {
                  setVacation(current => ({ ...current, endDate: date ? toIsoDate(date) : '' }))
                  setError(null)
                }}
              />
            </div>
            {periodError ? (
              <FieldError>{periodError}</FieldError>
            ) : estimate.data && validPeriod ? (
              <FieldDescription>
                {estimate.data.days} dias · pago em {MONTHS[estimate.data.paymentMonth]}/
                {estimate.data.paymentYear} · estimativa: bruto{' '}
                {formatPrice(estimate.data.gross / 100)} - INSS{' '}
                {formatPrice(estimate.data.inss / 100)} - IRRF{' '}
                {formatPrice(estimate.data.irrf / 100)}. Os dias de férias saem do salário do mês.
              </FieldDescription>
            ) : (
              <FieldDescription>
                Os dias de férias saem do salário do mês; o recibo é pago 2 dias antes do início.
              </FieldDescription>
            )}
          </Field>
        ) : (
          <MonthYearFields
            idPrefix="extra-period"
            label="Mês de recebimento"
            month={period.month}
            year={period.year}
            disabled={isPending}
            onChange={changePeriod}
          />
        )}

        {entriesView.map((entry, index) => (
          // Positional key (1ª/2ª parcela) keeps focus while the entry month/year changes
          <Field key={index} data-invalid={!!error} className="gap-1">
            <FieldLabel htmlFor={`extra-amount-${index}`}>
              {isVacation ? 'Valor líquido do recibo de férias' : 'Valor líquido'}
            </FieldLabel>
            <CurrencyInput
              id={`extra-amount-${index}`}
              value={entry.amount}
              disabled={isPending}
              aria-invalid={!!error}
              onChange={event => {
                const value = event.target.value
                setAmountTouched(true)
                setEntries(current =>
                  entriesView.map((e, i) =>
                    i === index ? { ...(current[i] ?? e), amount: value } : (current[i] ?? e),
                  ),
                )
                setError(null)
              }}
            />
          </Field>
        ))}
        {kind === 'fgts_birthday' && (
          <FieldDescription>
            Informe o valor disponível no app do FGTS e o mês do seu aniversário.
          </FieldDescription>
        )}
        {error && <FieldError>{error}</FieldError>}

        {!isVacation && (
          <Field className="gap-1">
            <FieldLabel>Dia do recebimento</FieldLabel>
            <Select
              items={RECEIVED_DAY_ITEMS}
              disabled={isPending}
              value={receivedDay || DEFAULT_DAY}
              onValueChange={value => setReceivedDay(!value || value === DEFAULT_DAY ? '' : value)}
            >
              <SelectTrigger aria-label="Dia do recebimento">
                <SelectValue />
              </SelectTrigger>
              <SelectContent alignItemWithTrigger={false} className="max-h-64">
                <SelectGroup>
                  <SelectItem value={DEFAULT_DAY}>Padrão</SelectItem>
                  {DAYS_OF_MONTH.map(day => (
                    <SelectItem key={day} value={day}>
                      Dia {day}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
            <FieldDescription>
              {receivedDay
                ? 'Paga as contas que vencem a partir desse dia.'
                : 'Em branco: junto com o salário (1ª parcela do 13º) ou no dia 20 (2ª parcela).'}
            </FieldDescription>
          </Field>
        )}

        <Field className="gap-1">
          <FieldLabel htmlFor="extra-description">Descrição (opcional)</FieldLabel>
          <InputGroup>
            <InputGroupInput
              id="extra-description"
              value={description}
              disabled={isPending}
              maxLength={120}
              placeholder="Ex.: Férias de julho"
              onChange={event => setDescription(event.target.value)}
            />
          </InputGroup>
        </Field>
      </FieldGroup>

      <DialogFooter>
        <DialogClose render={<Button type="button" variant="outline" disabled={isPending} />}>
          Cancelar
        </DialogClose>
        <Button type="submit" disabled={isPending}>
          {isPending ? <Loader className="animate-spin" /> : <Save />}
          {extra ? 'Salvar' : 'Adicionar'}
        </Button>
      </DialogFooter>
    </form>
  )
}

/**
 * Creates an extra income with a suggested, editable amount (RF-4, RF-5) - the 13º becomes two
 * entries (Nov/Dec) saved atomically - or edits an existing single entry (RF-6) when `extra` is given.
 */
export function ExtraIncomeDialog({
  extra,
  children,
}: {
  extra?: ExtraIncome
  children: ReactElement
}) {
  const [open, setOpen] = useState(false)

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={children} />
      <DialogContent className="sm:max-w-md">
        <ExtraIncomeContent extra={extra} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  )
}
