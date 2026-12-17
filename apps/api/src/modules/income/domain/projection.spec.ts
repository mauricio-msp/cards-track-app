import { describe, expect, it } from 'vitest'

import { monthSequence, payslipFor } from './projection'

const SALARY = { grossAmount: 771326, effectiveMonth: 0, effectiveYear: 2026 }
const DEDUCTIONS = 1200
const OFF = { calculateTaxes: false, dependents: 0 }
const ON = { calculateTaxes: true, dependents: 0 }

describe('monthSequence', () => {
  it('crosses the year boundary with 0-based months', () => {
    expect(monthSequence(10, 2026, 4)).toEqual([
      { month: 10, year: 2026 },
      { month: 11, year: 2026 },
      { month: 0, year: 2027 },
      { month: 1, year: 2027 },
    ])
  })
})

describe('payslipFor', () => {
  const salaries = [SALARY, { grossAmount: 800000, effectiveMonth: 2, effectiveYear: 2027 }]
  const net = (month: number, year: number) =>
    payslipFor(month, year, salaries, DEDUCTIONS, OFF).net

  it('uses the latest salary effective on or before the month, minus deductions', () => {
    expect(net(11, 2026)).toBe(770126)
    expect(net(1, 2027)).toBe(770126)
    expect(net(2, 2027)).toBe(798800)
  })

  it('returns zeros before any salary is effective', () => {
    expect(payslipFor(11, 2025, salaries, DEDUCTIONS, ON)).toEqual({
      gross: 0,
      inss: 0,
      irrf: 0,
      deductions: 0,
      net: 0,
      workedDays: 30,
    })
  })

  it('withholds INSS and IRRF when enabled (real case R$ 5.849,84)', () => {
    expect(payslipFor(11, 2026, salaries, DEDUCTIONS, ON)).toEqual({
      gross: 771326,
      inss: 88138,
      irrf: 97004,
      deductions: 1200,
      net: 584984,
      workedDays: 30,
    })
  })
})
