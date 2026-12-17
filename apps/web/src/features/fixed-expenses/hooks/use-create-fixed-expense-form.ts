import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { z } from 'zod'

import type { CreateFixedExpenseRequest } from '@/features/fixed-expenses/api/mutations'
import { useCreateFixedExpense } from '@/features/fixed-expenses/hooks/use-fixed-expense-mutations'
import { EXPENSE_TYPE_VALUES, fromExpenseType } from '@/features/fixed-expenses/lib/expense-type'
import {
  firstDueFromPaid,
  MAX_INSTALLMENTS,
  nextDueOnOrAfter,
  toIsoDate,
} from '@/features/fixed-expenses/lib/schedule'
import { formatValueToCents } from '@/lib/utils'

const optionalNumber = z.number().optional()

export const CreateFixedExpenseFormSchema = z
  .object({
    // No default: the user must pick one of the three types consciously
    type: z.enum(EXPENSE_TYPE_VALUES, { error: 'Escolha o tipo de despesa' }),
    name: z.string().trim().min(1, 'Nome é obrigatório').max(120, 'Nome muito longo'),
    memberId: z.string().min(1, 'Selecione o membro'),
    dueDay: z
      .number({ error: 'Informe o dia de vencimento' })
      .int('Dia inválido')
      .min(1, 'Dia deve ser entre 1 e 31')
      .max(31, 'Dia deve ser entre 1 e 31'),
    /** auto = derived from the due day (and paid count); date = the user informs the first date */
    startMode: z.enum(['auto', 'date']),
    firstDueDate: z.date().optional(),
    // Installment only
    installmentsCount: optionalNumber,
    paidInstallments: optionalNumber,
    amount: z.string({ error: 'Informe o valor' }).refine(value => {
      const cents = formatValueToCents(value)
      return cents !== null && cents > 0
    }, 'Informe um valor válido'),
  })
  .superRefine((data, ctx) => {
    if (data.startMode === 'date' && !data.firstDueDate) {
      ctx.addIssue({ code: 'custom', path: ['firstDueDate'], message: 'Informe a data' })
    }
    if (data.type !== 'installment') return

    const count = data.installmentsCount
    if (count === undefined || !Number.isInteger(count) || count < 1 || count > MAX_INSTALLMENTS) {
      ctx.addIssue({
        code: 'custom',
        path: ['installmentsCount'],
        message: `Informe de 1 a ${MAX_INSTALLMENTS} parcelas`,
      })
      return
    }
    const paid = data.paidInstallments ?? 0
    if (data.startMode === 'auto' && (!Number.isInteger(paid) || paid < 0 || paid > count)) {
      ctx.addIssue({
        code: 'custom',
        path: ['paidInstallments'],
        message: `Informe de 0 a ${count} parcelas pagas`,
      })
    }
  })

export type CreateFixedExpenseFormValues = z.infer<typeof CreateFixedExpenseFormSchema>

/** First due date the expense will be created with (shown as preview and sent to the api). */
export function resolveFirstDueDate(
  values: Partial<
    Pick<
      CreateFixedExpenseFormValues,
      'type' | 'dueDay' | 'startMode' | 'firstDueDate' | 'paidInstallments'
    >
  >,
  today: Date = new Date(),
): Date | null {
  if (values.startMode === 'date') return values.firstDueDate ?? null
  const dueDay = values.dueDay
  if (dueDay === undefined || !Number.isInteger(dueDay) || dueDay < 1 || dueDay > 31) return null
  return values.type === 'installment'
    ? firstDueFromPaid(today, dueDay, values.paidInstallments ?? 0)
    : nextDueOnOrAfter(today, dueDay)
}

/** Api payload for validated form values; the screen type becomes `kind` + `variableAmount`. */
export function toCreateRequest(
  values: CreateFixedExpenseFormValues,
  today: Date = new Date(),
): CreateFixedExpenseRequest | null {
  const amount = formatValueToCents(values.amount)
  const firstDueDate = resolveFirstDueDate(values, today)
  if (amount === null || !firstDueDate) return null

  const { kind, variableAmount } = fromExpenseType(values.type)
  const isInstallment = kind === 'installment'
  const paid = isInstallment && values.startMode === 'auto' ? (values.paidInstallments ?? 0) : 0

  return {
    name: values.name,
    memberId: values.memberId,
    kind,
    variableAmount: variableAmount || undefined,
    // Months without the due day (e.g. 31 in February) clamp to month end on the api
    dueDay: values.dueDay,
    firstDueDate: toIsoDate(firstDueDate),
    installmentsCount: isInstallment ? values.installmentsCount : undefined,
    paidInstallments: paid > 0 ? paid : undefined,
    amount,
  }
}

export function useCreateFixedExpenseForm({ onCreated }: { onCreated?: () => void } = {}) {
  const { mutateAsync, isPending } = useCreateFixedExpense()

  const form = useForm<CreateFixedExpenseFormValues>({
    resolver: zodResolver(CreateFixedExpenseFormSchema),
    defaultValues: {
      startMode: 'auto',
      name: '',
      memberId: '',
      amount: '',
      paidInstallments: 0,
    },
  })

  async function onSubmit(values: CreateFixedExpenseFormValues) {
    const request = toCreateRequest(values)
    if (!request) return // unreachable: validated by the schema

    await mutateAsync(request)
    form.reset()
    onCreated?.()
  }

  return { form, isPending, onSubmit: form.handleSubmit(onSubmit) }
}
