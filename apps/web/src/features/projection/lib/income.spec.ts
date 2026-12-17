import { describe, expect, it } from 'vitest'

import type { Salary } from '@/features/projection/api/schemas'

import { salaryFor, suggestExtraIncome, thirteenthInstallmentOf } from './income'

const version = (overrides: Partial<Salary>): Salary => ({
  id: 'a',
  grossAmount: 771326,
  effectiveMonth: 0,
  effectiveYear: 2026,
  payslip: { gross: 771326, inss: 88138, irrf: 97004, deductions: 1200, net: 584984 },
  estimates: { thirteenthFirst: 385663, thirteenthSecond: 200521, vacationThird: 178667 },
  ...overrides,
})

const salaries = [
  version({ id: 'a' }),
  version({
    id: 'b',
    effectiveMonth: 11,
    effectiveYear: 2027,
    estimates: { thirteenthFirst: 400000, thirteenthSecond: 210000, vacationThird: 190000 },
  }),
]

describe('suggestExtraIncome', () => {
  it('suggests one 13º installment at a time, in the chosen month', () => {
    expect(suggestExtraIncome('thirteenth', { month: 10, year: 2026 }, salaries, 1)).toEqual([
      { month: 10, year: 2026, amount: 385663 },
    ])
    expect(suggestExtraIncome('thirteenth', { month: 11, year: 2026 }, salaries, 2)).toEqual([
      { month: 11, year: 2026, amount: 200521 },
    ])
  })

  it('has no month-based suggestion for vacation (period-based), FGTS, other, or before any salary', () => {
    expect(suggestExtraIncome('vacation', { month: 6, year: 2027 }, salaries)).toEqual([])
    expect(suggestExtraIncome('fgts_birthday', { month: 4, year: 2027 }, salaries)).toEqual([])
    expect(suggestExtraIncome('other', { month: 4, year: 2027 }, salaries)).toEqual([])
    expect(suggestExtraIncome('thirteenth', { month: 4, year: 2025 }, salaries)).toEqual([])
  })
})

describe('salaryFor', () => {
  it('picks the latest version effective on or before the month', () => {
    expect(salaryFor({ month: 5, year: 2026 }, salaries)?.id).toBe('a')
    expect(salaryFor({ month: 0, year: 2028 }, salaries)?.id).toBe('b')
    expect(salaryFor({ month: 11, year: 2025 }, salaries)).toBeNull()
  })
})

describe('thirteenthInstallmentOf', () => {
  it('treats December entries as the 2nd installment', () => {
    expect(thirteenthInstallmentOf(11)).toBe(2)
    expect(thirteenthInstallmentOf(10)).toBe(1)
  })
})
