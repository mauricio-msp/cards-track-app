import type { FixedExpenseKind } from '@/features/fixed-expenses/api/schemas'

/** What the user picks on screen; the api stores it as `kind` + `variableAmount`. */
export const EXPENSE_TYPE_VALUES = ['installment', 'recurring-fixed', 'recurring-variable'] as const
export type ExpenseType = (typeof EXPENSE_TYPE_VALUES)[number]

const LABELS = {
  installment: 'Parcelada',
  'recurring-fixed': 'Recorrente - valor fixo',
  'recurring-variable': 'Recorrente - valor variável',
} satisfies Record<ExpenseType, string>

export const EXPENSE_TYPES: {
  value: ExpenseType
  label: string
  description: string
  examples: string
}[] = [
  {
    value: 'installment',
    label: LABELS.installment,
    description: 'Tem número de parcelas e termina.',
    examples: 'Financiamento, consórcio',
  },
  {
    value: 'recurring-fixed',
    label: LABELS['recurring-fixed'],
    description: 'Todo mês, sem fim, com o mesmo valor.',
    examples: 'Aluguel, internet, plano',
  },
  {
    value: 'recurring-variable',
    label: LABELS['recurring-variable'],
    description: 'Todo mês, sem fim, com valor que muda.',
    examples: 'Energia, água, gás',
  },
]

export const EXPENSE_TYPE_LABEL: Record<ExpenseType, string> = LABELS

export function toExpenseType(expense: {
  kind: FixedExpenseKind
  variableAmount: boolean
}): ExpenseType {
  if (expense.kind === 'installment') return 'installment'
  return expense.variableAmount ? 'recurring-variable' : 'recurring-fixed'
}

export function fromExpenseType(type: ExpenseType): {
  kind: FixedExpenseKind
  variableAmount: boolean
} {
  return {
    kind: type === 'installment' ? 'installment' : 'recurring',
    variableAmount: type === 'recurring-variable',
  }
}
