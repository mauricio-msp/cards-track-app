import { zodResolver } from '@hookform/resolvers/zod'
import { Loader, Save } from 'lucide-react'
import { type ReactElement, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { z } from 'zod'

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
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
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type {
  FixedExpenseInstallment,
  FixedExpenseSummary,
} from '@/features/fixed-expenses/api/schemas'
import { useUpdateFixedExpense } from '@/features/fixed-expenses/hooks/use-fixed-expense-mutations'
import { EXPENSE_TYPES } from '@/features/fixed-expenses/lib/expense-type'
import { countKindSwitchAffected } from '@/features/fixed-expenses/lib/schedule'
import { useMembers } from '@/features/member/hooks'

const EditFixedExpenseSchema = z.object({
  name: z.string().trim().min(1, 'Nome é obrigatório').max(120, 'Nome muito longo'),
  memberId: z.string().min(1, 'Selecione o membro'),
  variableAmount: z.boolean(),
})

const RECURRING_TYPES = EXPENSE_TYPES.filter(type => type.value !== 'installment')

type EditFixedExpenseValues = z.infer<typeof EditFixedExpenseSchema>

export function EditFixedExpenseDialog({
  expense,
  installments,
  children,
}: {
  expense: FixedExpenseSummary
  /** Used to tell how many months a fixed ↔ variable switch re-values */
  installments: FixedExpenseInstallment[]
  children: ReactElement
}) {
  const [open, setOpen] = useState(false)
  const [pendingSwitch, setPendingSwitch] = useState<EditFixedExpenseValues | null>(null)
  const recurring = expense.kind === 'recurring'
  const {
    data: { members },
  } = useMembers()
  const { mutateAsync, isPending } = useUpdateFixedExpense()
  const defaultValues = {
    name: expense.name,
    memberId: expense.memberId,
    variableAmount: expense.variableAmount,
  }
  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<EditFixedExpenseValues>({
    resolver: zodResolver(EditFixedExpenseSchema),
    values: defaultValues,
  })

  async function save(values: EditFixedExpenseValues) {
    const switching = recurring && values.variableAmount !== expense.variableAmount
    await mutateAsync({
      id: expense.id,
      name: values.name,
      memberId: values.memberId,
      ...(switching && { variableAmount: values.variableAmount }),
    })
    setPendingSwitch(null)
    setOpen(false)
  }

  const onSubmit = handleSubmit(async values => {
    // Switching the amount mode re-values future months: confirm first
    if (recurring && values.variableAmount !== expense.variableAmount) {
      setPendingSwitch(values)
      return
    }
    await save(values)
  })

  const affected = pendingSwitch
    ? countKindSwitchAffected(installments, pendingSwitch.variableAmount)
    : 0

  return (
    <Dialog
      onOpenChangeComplete={open => !open && reset(defaultValues)}
      open={open}
      onOpenChange={setOpen}
    >
      <DialogTrigger render={children} />
      <DialogContent className="sm:max-w-sm">
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>Editar despesa fixa</DialogTitle>
            <DialogDescription>
              {recurring
                ? 'Vencimento e data de início não podem ser alterados.'
                : 'Parcelas, vencimento e data de início não podem ser alterados.'}
            </DialogDescription>
          </DialogHeader>

          <FieldGroup>
            <Field data-invalid={!!errors.name} className="gap-1">
              <FieldLabel htmlFor="edit-fixed-expense-name">Nome</FieldLabel>
              <InputGroup>
                <InputGroupInput
                  id="edit-fixed-expense-name"
                  disabled={isPending}
                  aria-invalid={!!errors.name}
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
                    items={members.map(member => ({ value: member.id, label: member.name }))}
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

            {recurring && (
              <div className="flex flex-col gap-2">
                <span id="edit-fixed-expense-type-label" className="text-sm font-medium">
                  Valor
                </span>
                <Controller
                  name="variableAmount"
                  control={control}
                  render={({ field }) => (
                    <RadioGroup
                      aria-labelledby="edit-fixed-expense-type-label"
                      disabled={isPending}
                      value={field.value ? 'recurring-variable' : 'recurring-fixed'}
                      onValueChange={value => field.onChange(value === 'recurring-variable')}
                      className="gap-2"
                    >
                      {RECURRING_TYPES.map(option => (
                        <label
                          key={option.value}
                          htmlFor={`edit-fixed-expense-type-${option.value}`}
                          className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors hover:bg-muted/50 has-data-checked:border-primary has-data-checked:bg-primary/5 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring/50"
                        >
                          <RadioGroupItem
                            id={`edit-fixed-expense-type-${option.value}`}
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
              </div>
            )}
          </FieldGroup>

          <DialogFooter>
            <DialogClose render={<Button type="button" variant="outline" disabled={isPending} />}>
              Cancelar
            </DialogClose>
            <Button type="submit" disabled={isPending}>
              {isPending ? <Loader className="size-4 animate-spin" /> : <Save className="size-4" />}
              Salvar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>

      <AlertDialog
        open={pendingSwitch !== null}
        onOpenChange={next => !next && setPendingSwitch(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {pendingSwitch?.variableAmount
                ? 'Mudar para valor variável?'
                : 'Mudar para valor fixo?'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {affected === 0
                ? 'Nenhum mês terá o valor alterado.'
                : pendingSwitch?.variableAmount
                  ? `${affected} ${affected === 1 ? 'mês futuro passa a ser estimado' : 'meses futuros passam a ser estimados'} pela média dos últimos valores confirmados.`
                  : `${affected} ${affected === 1 ? 'mês estimado passa' : 'meses estimados passam'} a usar o último valor confirmado como valor fixo.`}{' '}
              Meses pagos não mudam.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isPending}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              disabled={isPending}
              // Failures are reported by the mutation toast; keep the dialog open to retry
              onClick={() => pendingSwitch && save(pendingSwitch).catch(() => undefined)}
            >
              {isPending && <Loader className="size-4 animate-spin" />}
              Confirmar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Dialog>
  )
}
