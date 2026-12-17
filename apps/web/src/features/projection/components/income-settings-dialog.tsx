import { Loader, Plus, Save, Trash2 } from 'lucide-react'
import {
  type FormEvent,
  type ReactElement,
  type Ref,
  type RefObject,
  useRef,
  useState,
} from 'react'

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
import { HiddenValue } from '@/components/ui/hidden-value'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from '@/components/ui/input-group'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { Switch } from '@/components/ui/switch'
import { formatIsoDate } from '@/features/fixed-expenses/lib/schedule'
import { useMembers } from '@/features/member/hooks'
import { MonthYearFields } from '@/features/projection/components/month-year-fields'
import {
  useCreateDeduction,
  useDeleteDeduction,
  useDeleteSalary,
  useCurrentMonthProjection,
  useIncome,
  useUpdateIncomeSettings,
  useUpsertSalary,
} from '@/features/projection/hooks/use-income'
import {
  applyPercentMask,
  checkYieldRates,
  hundredthsToPercentInput,
  percentToHundredths,
  salaryFor,
  type YieldRatesError,
} from '@/features/projection/lib/income'
import {
  cashEvents,
  eventLabel,
  timeline,
  toScenarioMonth,
} from '@/features/projection/lib/scenario'
import { MONTHS } from '@/helpers/months'
import { applyBRLMask, cn, formatPrice, formatValueToCents } from '@/lib/utils'

/** 'last' = last business day; otherwise the fixed day of the month */
const SALARY_PAY_DAY_ITEMS: Record<string, string> = {
  last: 'Último dia útil do mês',
  ...Object.fromEntries(Array.from({ length: 31 }, (_, i) => [String(i + 1), `Todo dia ${i + 1}`])),
}

const FORM_ID = 'income-settings-form'
const money = (cents: number) => (
  <HiddenValue placeholder="****">{formatPrice(cents / 100)}</HiddenValue>
)

/** Every receipt and bill of the current month, so the user can check the day-1 balance. */
function MonthFlowPreview() {
  const { data: month, isPending, isError } = useCurrentMonthProjection()
  const title = `Entradas e saídas de ${MONTHS[new Date().getMonth()].toLowerCase()}`

  return (
    <section aria-labelledby="month-flow-title" className="flex flex-col gap-1.5">
      <h3 id="month-flow-title" className="text-sm font-medium">
        {title}
      </h3>
      {isPending ? (
        <p className="text-xs text-muted-foreground">Carregando…</p>
      ) : isError ? (
        <p className="text-xs text-destructive">Não foi possível carregar as contas do mês.</p>
      ) : !month || month.bills.length + month.withExtras.receipts.length === 0 ? (
        <p className="text-xs text-muted-foreground">Nenhuma entrada ou saída neste mês.</p>
      ) : (
        <>
          <ul className="flex max-h-48 flex-col overflow-y-auto rounded-md border text-xs">
            {cashEvents(timeline(toScenarioMonth(month, 'with'))).map(event => (
              <li
                key={`${event.id}-${event.date}`}
                className="grid grid-cols-[2.75rem_1fr_auto] gap-2 border-b px-2 py-1 last:border-b-0"
              >
                <span className="text-muted-foreground tabular-nums">
                  {formatIsoDate(event.date).slice(0, 5)}
                </span>
                <span className="truncate">{eventLabel(event)}</span>
                <span
                  className={cn(
                    'tabular-nums',
                    event.sign > 0 && 'text-green-700 dark:text-green-400',
                  )}
                >
                  {event.sign > 0 ? '+' : '-'} {money(event.amount)}
                </span>
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted-foreground">
            O mês começa com o que entrou no mês anterior (salário e rendas extras). O que faltar
            sai da reserva.
          </p>
        </>
      )}
    </section>
  )
}

/** Own <form>, outside the salary form, so Enter here adds a deduction instead of saving salary. */
function DeductionsEditor() {
  const {
    data: { deductions },
  } = useIncome()
  const createDeduction = useCreateDeduction()
  const deleteDeduction = useDeleteDeduction()
  const [name, setName] = useState('')
  const [amount, setAmount] = useState('')
  const [error, setError] = useState<string | null>(null)

  function handleAdd(event: FormEvent) {
    event.preventDefault()
    const cents = formatValueToCents(amount)
    if (!name.trim() || cents === null || cents <= 0) {
      setError('Informe nome e valor do desconto')
      return
    }
    createDeduction.mutate(
      { name: name.trim(), amount: cents },
      {
        onSuccess: () => {
          setName('')
          setAmount('')
          setError(null)
        },
      },
    )
  }

  return (
    <form onSubmit={handleAdd} aria-labelledby="deductions-label">
      <Field className="gap-2">
        <FieldLabel id="deductions-label">Outros descontos fixos</FieldLabel>
        {deductions.length > 0 && (
          <ul className="flex flex-col gap-1">
            {deductions.map(deduction => (
              <li
                key={deduction.id}
                className="flex items-center justify-between rounded-md border px-3 py-1.5 text-sm"
              >
                <span>{deduction.name}</span>
                <span className="flex items-center gap-2 tabular-nums">
                  - {money(deduction.amount)}
                  <Button
                    type="button"
                    size="icon-xs"
                    variant="ghost"
                    disabled={deleteDeduction.isPending}
                    onClick={() => deleteDeduction.mutate(deduction.id)}
                    aria-label={`Remover desconto ${deduction.name}`}
                  >
                    <Trash2 />
                  </Button>
                </span>
              </li>
            ))}
          </ul>
        )}
        <div className="grid grid-cols-[1fr_8rem_auto] gap-2">
          <InputGroup>
            <InputGroupInput
              value={name}
              placeholder="Ex.: Plano de saúde"
              aria-label="Nome do desconto"
              onChange={event => {
                setName(event.target.value)
                setError(null)
              }}
            />
          </InputGroup>
          <InputGroup>
            <InputGroupInput
              value={amount}
              inputMode="numeric"
              placeholder="0,00"
              aria-label="Valor do desconto"
              onChange={event => {
                setAmount(applyBRLMask(event.target.value))
                setError(null)
              }}
            />
          </InputGroup>
          <Button
            type="submit"
            variant="outline"
            disabled={createDeduction.isPending}
            aria-label="Adicionar desconto"
          >
            {createDeduction.isPending ? <Loader className="animate-spin" /> : <Plus />}
          </Button>
        </div>
        {error && <FieldError>{error}</FieldError>}
      </Field>
    </form>
  )
}

/** Saved salary versions with their payslip; deleting fixes a wrong effective month (RF-2). */
function SalaryVersions() {
  const {
    data: { salaries },
  } = useIncome()
  const deleteSalary = useDeleteSalary()
  if (salaries.length === 0) return null

  return (
    <Field className="gap-2">
      <FieldLabel>Vigências cadastradas</FieldLabel>
      <ul className="flex flex-col gap-1">
        {salaries.map(salary => {
          const label = `${MONTHS[salary.effectiveMonth]}/${salary.effectiveYear}`
          const { payslip } = salary
          return (
            <li key={salary.id} className="rounded-md border px-3 py-2 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium">A partir de {label}</span>
                <Button
                  type="button"
                  size="icon-xs"
                  variant="ghost"
                  disabled={deleteSalary.isPending}
                  onClick={() => deleteSalary.mutate(salary.id)}
                  aria-label={`Excluir salário vigente a partir de ${label}`}
                >
                  <Trash2 />
                </Button>
              </div>
              <dl className="mt-1 grid grid-cols-2 gap-x-4 text-xs text-muted-foreground">
                <dt>Bruto</dt>
                <dd className="text-right tabular-nums">{money(payslip.gross)}</dd>
                <dt>INSS</dt>
                <dd className="text-right tabular-nums">- {money(payslip.inss)}</dd>
                <dt>IRRF</dt>
                <dd className="text-right tabular-nums">- {money(payslip.irrf)}</dd>
                <dt>Outros descontos</dt>
                <dd className="text-right tabular-nums">- {money(payslip.deductions)}</dd>
                <dt className="font-semibold text-foreground">Líquido</dt>
                <dd className="text-right font-semibold text-foreground tabular-nums">
                  {money(payslip.net)}
                </dd>
              </dl>
            </li>
          )
        })}
      </ul>
    </Field>
  )
}

/** Mounted only while the dialog is open: members load on demand and state starts fresh. */
function IncomeSettingsContent({
  onDone,
  reserveRef,
  cdiRef,
}: {
  onDone: () => void
  reserveRef: Ref<HTMLInputElement>
  cdiRef: RefObject<HTMLInputElement | null>
}) {
  const now = new Date()
  const {
    data: { salaries, settings },
  } = useIncome()
  const {
    data: { members },
  } = useMembers()
  const upsertSalary = useUpsertSalary()
  const updateSettings = useUpdateIncomeSettings()

  const current = salaryFor({ month: now.getMonth(), year: now.getFullYear() }, salaries)
  const [gross, setGross] = useState(current ? applyBRLMask(String(current.grossAmount)) : '')
  const [period, setPeriod] = useState({ month: now.getMonth(), year: now.getFullYear() })
  const [memberId, setMemberId] = useState(settings.memberId ?? '')
  const [calculateTaxes, setCalculateTaxes] = useState(settings.calculateTaxes)
  const [dependents, setDependents] = useState(String(settings.dependents))
  // '' = last business day of the month
  const [salaryPayDay, setSalaryPayDay] = useState(
    settings.salaryPayDay ? String(settings.salaryPayDay) : '',
  )
  // '' = reserve not tracked
  const initialReserve =
    settings.emergencyReserve === null ? '' : applyBRLMask(String(settings.emergencyReserve))
  const [reserve, setReserve] = useState(initialReserve)
  const [saveSurplus, setSaveSurplus] = useState(settings.saveSurplus)
  const initialCdi = hundredthsToPercentInput(settings.cdiAnnualRate)
  const initialCdiShare = hundredthsToPercentInput(settings.cdiPercentage)
  const [cdi, setCdi] = useState(initialCdi)
  const [cdiShare, setCdiShare] = useState(initialCdiShare)
  const [error, setError] = useState<string | null>(null)
  const [rateError, setRateError] = useState<YieldRatesError | null>(null)
  const cdiShareRef = useRef<HTMLInputElement>(null)

  const isPending = upsertSalary.isPending || updateSettings.isPending
  // The rate error is read again whenever the field it points to gets focus
  const describedBy = (field: YieldRatesError['field']) =>
    rateError?.field === field
      ? 'yield-rates-description yield-rates-error'
      : 'yield-rates-description'

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const grossCents = formatValueToCents(gross)
    const dependentsCount = Number(dependents)
    if (grossCents === null || grossCents <= 0) {
      setError('Informe o salário bruto')
      return
    }
    if (!Number.isInteger(dependentsCount) || dependentsCount < 0 || dependentsCount > 20) {
      setError('Dependentes deve ser um número entre 0 e 20')
      return
    }
    // Empty = not tracked; an unreadable value must not turn into an empty (0) reserve
    const reserveCents = reserve.trim() ? formatValueToCents(reserve) : null
    if (reserve.trim() && (reserveCents === null || reserveCents < 0)) {
      setError('Informe um valor válido para a reserva de emergência')
      return
    }

    const cdiRate = percentToHundredths(cdi)
    const cdiPercentage = percentToHundredths(cdiShare)
    const invalidRate = checkYieldRates(cdiRate, cdiPercentage)
    if (invalidRate) {
      setRateError(invalidRate)
      const invalidInput = invalidRate.field === 'cdiAnnualRate' ? cdiRef : cdiShareRef
      invalidInput.current?.focus()
      return
    }

    // Errors are toasted by the mutation hooks; keep the dialog open so the user can retry
    try {
      await updateSettings.mutateAsync({
        calculateTaxes,
        dependents: dependentsCount,
        salaryPayDay: salaryPayDay ? Number(salaryPayDay) : null,
        // Re-dated to this month only when the user changed it
        ...(reserve !== initialReserve ? { emergencyReserve: reserveCents } : {}),
        ...(saveSurplus !== settings.saveSurplus ? { saveSurplus } : {}),
        ...(cdi !== initialCdi ? { cdiAnnualRate: cdiRate } : {}),
        ...(cdiShare !== initialCdiShare ? { cdiPercentage } : {}),
        ...(memberId && memberId !== settings.memberId ? { memberId } : {}),
      })
      await upsertSalary.mutateAsync({
        grossAmount: grossCents,
        effectiveMonth: period.month,
        effectiveYear: period.year,
      })
      onDone()
    } catch {
      // already reported
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Configurar renda</DialogTitle>
        <DialogDescription>
          Salário bruto com INSS e IRRF calculados pelas tabelas oficiais, menos seus descontos
          fixos.
        </DialogDescription>
      </DialogHeader>

      <form id={FORM_ID} onSubmit={handleSubmit}>
        <FieldGroup>
          <Field data-invalid={!!error} className="gap-1">
            <FieldLabel htmlFor="salary-gross">Salário bruto</FieldLabel>
            <CurrencyInput
              id="salary-gross"
              value={gross}
              disabled={isPending}
              aria-invalid={!!error}
              onChange={event => {
                setGross(event.target.value)
                setError(null)
              }}
            />
            {error && <FieldError>{error}</FieldError>}
          </Field>

          <MonthYearFields
            idPrefix="salary-effective"
            label="Vale a partir de"
            month={period.month}
            year={period.year}
            disabled={isPending}
            onChange={setPeriod}
          />

          <div className="grid grid-cols-[1fr_auto] items-start gap-4">
            <Field orientation="horizontal" className="gap-3">
              <Switch
                id="calculate-taxes"
                aria-describedby="calculate-taxes-description"
                checked={calculateTaxes}
                disabled={isPending}
                onCheckedChange={setCalculateTaxes}
              />
              <div className="flex flex-col gap-0.5">
                <FieldLabel htmlFor="calculate-taxes">Descontar INSS e IRRF</FieldLabel>
                <FieldDescription id="calculate-taxes-description">
                  Tabelas 2026 e redutor da Lei 15.270/2025.
                </FieldDescription>
              </div>
            </Field>
            <Field className="w-24 gap-1">
              <FieldLabel htmlFor="irrf-dependents">Dependentes</FieldLabel>
              <InputGroup>
                <InputGroupInput
                  id="irrf-dependents"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={20}
                  disabled={isPending || !calculateTaxes}
                  value={dependents}
                  onChange={event => {
                    setDependents(event.target.value)
                    setError(null)
                  }}
                />
              </InputGroup>
            </Field>
          </div>

          <Field className="gap-1">
            <FieldLabel>Dia do pagamento do salário</FieldLabel>
            <Select
              items={SALARY_PAY_DAY_ITEMS}
              disabled={isPending}
              value={salaryPayDay || 'last'}
              onValueChange={value => setSalaryPayDay(!value || value === 'last' ? '' : value)}
            >
              <SelectTrigger aria-label="Dia do pagamento do salário">
                <SelectValue />
              </SelectTrigger>
              <SelectContent alignItemWithTrigger={false} className="max-h-64">
                <SelectGroup>
                  {Object.entries(SALARY_PAY_DAY_ITEMS).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
            <FieldDescription>
              O salário entra nessa data e paga as contas que vencem depois dela.
            </FieldDescription>
          </Field>

          <Field className="gap-1">
            <FieldLabel htmlFor="emergency-reserve">
              Reserva de emergência no início do mês
            </FieldLabel>
            <CurrencyInput
              ref={reserveRef}
              id="emergency-reserve"
              value={reserve}
              disabled={isPending}
              onChange={event => setReserve(event.target.value)}
            />
            <FieldDescription>
              Usada para cobrir o que faltar antes do salário cair. Deixe vazio para não acompanhar
              o saldo dela.
            </FieldDescription>
          </Field>

          <Field orientation="horizontal" className="gap-3">
            <Switch
              id="save-surplus"
              aria-describedby="save-surplus-description"
              checked={saveSurplus}
              disabled={isPending}
              onCheckedChange={setSaveSurplus}
            />
            <div className="flex flex-col gap-0.5">
              <FieldLabel htmlFor="save-surplus">Guardar a sobra na reserva</FieldLabel>
              <FieldDescription id="save-surplus-description">
                No dia do salário, o que sobrou e não vai ser preciso até o próximo salário vai pra
                reserva.
              </FieldDescription>
            </div>
          </Field>

          <Field className="gap-1">
            <div className="grid grid-cols-2 gap-3">
              <Field data-invalid={rateError?.field === 'cdiAnnualRate'} className="gap-1">
                <FieldLabel htmlFor="cdi-annual-rate">
                  CDI ao ano<span className="sr-only"> (%)</span>
                </FieldLabel>
                <InputGroup>
                  <InputGroupInput
                    ref={cdiRef}
                    id="cdi-annual-rate"
                    inputMode="numeric"
                    placeholder="14,90"
                    disabled={isPending}
                    aria-invalid={rateError?.field === 'cdiAnnualRate'}
                    aria-describedby={describedBy('cdiAnnualRate')}
                    value={cdi}
                    onChange={event => {
                      setCdi(applyPercentMask(event.target.value))
                      setRateError(null)
                    }}
                  />
                  <InputGroupAddon align="inline-end">
                    <InputGroupText>%</InputGroupText>
                  </InputGroupAddon>
                </InputGroup>
              </Field>
              <Field data-invalid={rateError?.field === 'cdiPercentage'} className="gap-1">
                <FieldLabel htmlFor="cdi-percentage">
                  Rende do CDI<span className="sr-only"> (%)</span>
                </FieldLabel>
                <InputGroup>
                  <InputGroupInput
                    ref={cdiShareRef}
                    id="cdi-percentage"
                    inputMode="numeric"
                    placeholder="100,00"
                    disabled={isPending}
                    aria-invalid={rateError?.field === 'cdiPercentage'}
                    aria-describedby={describedBy('cdiPercentage')}
                    value={cdiShare}
                    onChange={event => {
                      setCdiShare(applyPercentMask(event.target.value))
                      setRateError(null)
                    }}
                  />
                  <InputGroupAddon align="inline-end">
                    <InputGroupText>%</InputGroupText>
                  </InputGroupAddon>
                </InputGroup>
              </Field>
            </div>
            <FieldDescription id="yield-rates-description">
              Taxa anual atual do CDI e quanto dele a reserva rende; atualize quando mudar. Deixe
              vazio para não calcular rendimento.
            </FieldDescription>
            {rateError && <FieldError id="yield-rates-error">{rateError.message}</FieldError>}
          </Field>

          <MonthFlowPreview />

          <Field className="gap-1">
            <FieldLabel>Meu membro</FieldLabel>
            <Select
              items={members.map(member => ({ value: member.id, label: member.name }))}
              disabled={isPending}
              value={memberId || null}
              onValueChange={value => setMemberId(value ?? '')}
            >
              <SelectTrigger aria-label="Meu membro">
                <SelectValue placeholder="Selecione o membro que representa você" />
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
            <FieldDescription>
              Só as compras desse membro entram como suas despesas.
            </FieldDescription>
          </Field>
        </FieldGroup>
      </form>

      <Separator />
      <DeductionsEditor />
      <SalaryVersions />

      <DialogFooter>
        <DialogClose render={<Button type="button" variant="outline" disabled={isPending} />}>
          Fechar
        </DialogClose>
        <Button type="submit" form={FORM_ID} disabled={isPending}>
          {isPending ? <Loader className="animate-spin" /> : <Save />}
          Salvar salário
        </Button>
      </DialogFooter>
    </>
  )
}

/**
 * Gross salary (with effective month), taxes, fixed deductions and "my member" (RF-1..RF-3).
 * `focus` opens it on the emergency reserve or the CDI field (shortcuts from the summary).
 */
export function IncomeSettingsDialog({
  children,
  focus,
}: {
  children: ReactElement
  focus?: 'reserve' | 'cdi'
}) {
  const [open, setOpen] = useState(false)
  const reserveRef = useRef<HTMLInputElement>(null)
  const cdiRef = useRef<HTMLInputElement>(null)

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={children} />
      <DialogContent
        className="max-h-[90vh] overflow-y-auto sm:max-w-md"
        initialFocus={focus === 'reserve' ? reserveRef : focus === 'cdi' ? cdiRef : undefined}
      >
        <IncomeSettingsContent
          onDone={() => setOpen(false)}
          reserveRef={reserveRef}
          cdiRef={cdiRef}
        />
      </DialogContent>
    </Dialog>
  )
}
