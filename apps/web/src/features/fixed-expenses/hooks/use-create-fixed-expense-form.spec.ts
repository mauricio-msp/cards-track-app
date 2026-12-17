import { describe, expect, it } from 'vitest'

import {
  CreateFixedExpenseFormSchema,
  toCreateRequest,
} from '@/features/fixed-expenses/hooks/use-create-fixed-expense-form'

const TODAY = new Date(2026, 11, 4) // 2026-12-04

const base = {
  name: 'Conta',
  memberId: 'm1',
  dueDay: 10,
  startMode: 'auto',
  amount: '250,00',
  paidInstallments: 0,
} as const

describe('create fixed expense form', () => {
  it('requires choosing a type (no default)', () => {
    const result = CreateFixedExpenseFormSchema.safeParse(base)
    expect(result.success).toBe(false)
    expect(result.error?.issues.find(i => i.path[0] === 'type')?.message).toBe(
      'Escolha o tipo de despesa',
    )
  })

  it('variable recurring → kind recurring + variableAmount, no installments', () => {
    const values = CreateFixedExpenseFormSchema.parse({ ...base, type: 'recurring-variable' })
    expect(toCreateRequest(values, TODAY)).toEqual({
      name: 'Conta',
      memberId: 'm1',
      kind: 'recurring',
      variableAmount: true,
      dueDay: 10,
      firstDueDate: '2026-12-10',
      installmentsCount: undefined,
      paidInstallments: undefined,
      amount: 25000,
    })
  })

  it('fixed recurring → kind recurring without variableAmount', () => {
    const values = CreateFixedExpenseFormSchema.parse({ ...base, type: 'recurring-fixed' })
    expect(toCreateRequest(values, TODAY)).toMatchObject({
      kind: 'recurring',
      variableAmount: undefined,
      installmentsCount: undefined,
    })
  })

  it('installment → kind installment with count and paid installments', () => {
    const values = CreateFixedExpenseFormSchema.parse({
      ...base,
      type: 'installment',
      installmentsCount: 12,
      paidInstallments: 2,
    })
    expect(toCreateRequest(values, TODAY)).toMatchObject({
      kind: 'installment',
      variableAmount: undefined,
      installmentsCount: 12,
      paidInstallments: 2,
    })
  })

  it('installment still requires the number of installments', () => {
    const result = CreateFixedExpenseFormSchema.safeParse({ ...base, type: 'installment' })
    expect(result.success).toBe(false)
  })
})
