import { describe, expect, it } from 'vitest'

import { computeInss, computeIrrf, computePayslip, estimateExtraIncomes } from './payroll-taxes'

const ON = { calculateTaxes: true, dependents: 0 }

describe('computeInss (2026)', () => {
  it('applies progressive brackets (R$ 3.000,00 → R$ 248,61)', () => {
    expect(computeInss(300000, 2026)).toBe(24861)
  })

  it('computes the real case (R$ 7.713,26 → R$ 881,38)', () => {
    expect(computeInss(771326, 2026)).toBe(88138)
  })

  it('caps at the ceiling R$ 8.475,55', () => {
    expect(computeInss(1500000, 2026)).toBe(computeInss(847555, 2026))
    expect(computeInss(847555, 2026)).toBe(98810)
  })

  it('uses the latest table for later years', () => {
    expect(computeInss(771326, 2028)).toBe(88138)
  })
})

describe('computeIrrf', () => {
  it('is zero up to R$ 5.000 thanks to the Lei 15.270 reduction', () => {
    const inss = computeInss(500000, 2026)
    expect(computeIrrf(500000, inss, 0, 2026)).toBe(0)
  })

  it('applies the partial reduction between R$ 5.000 and R$ 7.350', () => {
    const gross = 600000
    const inss = computeInss(gross, 2026) // 64551
    const base = gross - inss // 535449
    const tax = Math.round(base * 0.275 - 90873)
    const reduction = Math.round(97862 - 0.133145 * gross)
    expect(computeIrrf(gross, inss, 0, 2026)).toBe(tax - reduction)
  })

  it('computes the real case without reduction (R$ 970,04)', () => {
    expect(computeIrrf(771326, 88138, 0, 2026)).toBe(97004)
  })

  it('deducts dependents from the base', () => {
    expect(computeIrrf(771326, 88138, 1, 2026)).toBe(97004 - Math.round(18959 * 0.275))
  })
})

describe('computePayslip', () => {
  it('real case: R$ 7.713,26 − INSS − IRRF − R$ 12,00 = R$ 5.849,84', () => {
    expect(computePayslip(771326, 1200, 2026, ON)).toEqual({
      gross: 771326,
      inss: 88138,
      irrf: 97004,
      deductions: 1200,
      net: 584984,
    })
  })

  it('skips taxes when disabled', () => {
    expect(computePayslip(771326, 1200, 2026, { calculateTaxes: false, dependents: 0 }).net).toBe(
      770126,
    )
  })
})

describe('estimateExtraIncomes', () => {
  it('splits the 13º: gross half in Nov, half minus taxes on the full 13º in Dec', () => {
    const estimate = estimateExtraIncomes(771326, 2026, ON)
    expect(estimate.thirteenthFirst).toBe(385663)
    expect(estimate.thirteenthSecond).toBe(771326 - 385663 - 88138 - 97004)
  })

  it('estimates the vacation third net of the extra taxes', () => {
    const { vacationThird } = estimateExtraIncomes(771326, 2026, ON)
    const third = computePayslip(Math.round((771326 * 4) / 3), 0, 2026, ON).net
    expect(vacationThird).toBe(third - computePayslip(771326, 0, 2026, ON).net)
    expect(vacationThird).toBeGreaterThan(0)
    expect(vacationThird).toBeLessThan(Math.round(771326 / 3))
  })
})
