import { Loader, Plus, Save, Trash2 } from 'lucide-react'
import { type FormEvent, type ReactElement, useState } from 'react'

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
import { InputGroup, InputGroupInput } from '@/components/ui/input-group'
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
import { useMembers } from '@/features/member/hooks'
import { MonthYearFields } from '@/features/projection/components/month-year-fields'
import {
  useCreateDeduction,
  useDeleteDeduction,
  useDeleteSalary,
  useIncome,
  useUpdateIncomeSettings,
  useUpsertSalary,
} from '@/features/projection/hooks/use-income'
import { salaryFor } from '@/features/projection/lib/income'
import { MONTHS } from '@/helpers/months'
import { applyBRLMask, formatPrice, formatValueToCents } from '@/lib/utils'

/** 'last' = last business day; otherwise the fixed day of the month */
const SALARY_PAY_DAY_ITEMS: Record<string, string> = {
  last: 'Último dia útil do mês',
  ...Object.fromEntries(Array.from({ length: 31 }, (_, i) => [String(i + 1), `Todo dia ${i + 1}`])),
}

const FORM_ID = 'income-settings-form'
const money = (cents: number) => (
  <HiddenValue placeholder="****">{formatPrice(cents / 100)}</HiddenValue>
)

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
                <dd className="text-right tabular-nums font-semibold text-foreground">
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
function IncomeSettingsContent({ onDone }: { onDone: () => void }) {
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
  const initialSavings = applyBRLMask(String(settings.savingsBalance))
  const [savings, setSavings] = useState(initialSavings)
  const [error, setError] = useState<string | null>(null)

  const isPending = upsertSalary.isPending || updateSettings.isPending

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

    // Errors are toasted by the mutation hooks; keep the dialog open so the user can retry
    try {
      await updateSettings.mutateAsync({
        calculateTaxes,
        dependents: dependentsCount,
        salaryPayDay: salaryPayDay ? Number(salaryPayDay) : null,
        // Only re-date the balance when the user changed it
        ...(savings !== initialSavings ? { savingsBalance: formatValueToCents(savings) ?? 0 } : {}),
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
                checked={calculateTaxes}
                disabled={isPending}
                onCheckedChange={setCalculateTaxes}
              />
              <div className="flex flex-col gap-0.5">
                <FieldLabel htmlFor="calculate-taxes">Descontar INSS e IRRF</FieldLabel>
                <FieldDescription>Tabelas 2026 e redutor da Lei 15.270/2025.</FieldDescription>
              </div>
            </Field>
            <Field className="gap-1 w-24">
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
            <FieldLabel htmlFor="savings-balance">Saldo em conta hoje</FieldLabel>
            <CurrencyInput
              id="savings-balance"
              value={savings}
              disabled={isPending}
              onChange={event => setSavings(event.target.value)}
            />
            <FieldDescription>
              Quanto você tem disponível agora (ex.: o que entrou no fim do mês). Contas que vencem
              até hoje são consideradas pagas.
            </FieldDescription>
          </Field>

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

/** Gross salary (with effective month), taxes, fixed deductions and "my member" (RF-1..RF-3). */
export function IncomeSettingsDialog({ children }: { children: ReactElement }) {
  const [open, setOpen] = useState(false)

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={children} />
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
        <IncomeSettingsContent onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  )
}
