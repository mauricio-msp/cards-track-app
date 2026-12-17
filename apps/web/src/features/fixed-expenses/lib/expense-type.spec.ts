import { describe, expect, it } from 'vitest'

import {
  EXPENSE_TYPE_LABEL,
  EXPENSE_TYPE_VALUES,
  fromExpenseType,
  toExpenseType,
} from '@/features/fixed-expenses/lib/expense-type'

describe('expense type mapping', () => {
  it.each([
    ['installment', { kind: 'installment', variableAmount: false }],
    ['recurring-fixed', { kind: 'recurring', variableAmount: false }],
    ['recurring-variable', { kind: 'recurring', variableAmount: true }],
  ] as const)('%s maps to the api fields and back', (type, api) => {
    expect(fromExpenseType(type)).toEqual(api)
    expect(toExpenseType(api)).toBe(type)
  })

  it('ignores variableAmount on installment expenses', () => {
    expect(toExpenseType({ kind: 'installment', variableAmount: true })).toBe('installment')
  })

  it('has a label for every type, using hyphen (never long dashes)', () => {
    for (const type of EXPENSE_TYPE_VALUES) {
      expect(EXPENSE_TYPE_LABEL[type]).toBeTruthy()
      expect(EXPENSE_TYPE_LABEL[type]).not.toMatch(/[—–]/)
    }
  })
})
