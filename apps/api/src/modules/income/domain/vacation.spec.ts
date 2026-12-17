import { describe, expect, it } from 'vitest'

import { computePayslip } from './payroll-taxes'
import {
  computeMonthPayslip,
  computeVacationPay,
  vacationDays,
  vacationDaysByMonth,
  vacationPaymentMonth,
} from './vacation'

const GROSS = 771326
const ON = { calculateTaxes: true, dependents: 0 }

describe('vacation period', () => {
  it('counts calendar days inclusive (16/12 → 31/12 = 16 days)', () => {
    expect(vacationDays('2026-12-16', '2026-12-31')).toBe(16)
  })

  it('is paid 2 days before the start, possibly in the previous month', () => {
    expect(vacationPaymentMonth('2026-12-16')).toEqual({ month: 11, year: 2026 })
    expect(vacationPaymentMonth('2027-01-01')).toEqual({ month: 11, year: 2026 })
  })

  it('splits days across months', () => {
    expect(Object.fromEntries(vacationDaysByMonth('2026-12-15', '2027-01-13'))).toEqual({
      '2026-11': 17,
      '2027-0': 13,
    })
  })
})

describe('computeVacationPay', () => {
  it('pays days + 1/3 with its own INSS and IRRF (real case close to the R$ 4.652 receipt)', () => {
    const pay = computeVacationPay(GROSS, 16, 2026, ON)
    expect(pay.gross).toBe(548498)
    expect(pay.inss).toBe(56942)
    expect(pay.net).toBe(pay.gross - pay.inss - pay.irrf)
    expect(pay.net).toBeGreaterThan(450000)
    expect(pay.net).toBeLessThan(480000)
  })
})

describe('computeMonthPayslip', () => {
  it('equals the regular payslip without vacation', () => {
    const regular = computePayslip(GROSS, 1200, 2026, ON)
    expect(computeMonthPayslip(GROSS, 1200, 2026, ON)).toEqual({ ...regular, workedDays: 30 })
  })

  it('December with 16 vacation days: 14 worked days, INSS completing the ceiling', () => {
    expect(computeMonthPayslip(GROSS, 1200, 2026, ON, 16)).toEqual({
      gross: 359952,
      inss: 98810 - 56942,
      irrf: 0, // R$ 3.599,52 gets the full Lei 15.270 reduction
      deductions: 1200,
      net: 359952 - 41868 - 1200,
      workedDays: 14,
    })
  })

  it('a whole month of vacation leaves only the deductions', () => {
    const payslip = computeMonthPayslip(GROSS, 1200, 2026, ON, 31)
    expect(payslip.workedDays).toBe(0)
    expect(payslip.gross).toBe(0)
  })

  it('skips taxes when disabled', () => {
    const off = computeMonthPayslip(GROSS, 0, 2026, { calculateTaxes: false, dependents: 0 }, 16)
    expect(off.net).toBe(359952)
  })
})
