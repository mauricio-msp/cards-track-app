import { describe, expect, it } from 'vitest'

import { IncomeSchema, ProjectionSchema } from './schemas'

const flow = {
  openingBalance: 200000,
  receipts: [],
  receiptsTotal: 0,
  result: 0,
  closingBalance: 400000,
  lowestBalance: 80000,
  lowestBalanceDate: '2026-12-10',
  reserveOpening: 500000,
  reserveClosing: 585821,
  reserveUsed: 0,
  reserveWithdrawals: [],
  reserveDepletedOn: null,
  reserveDeposit: { date: '2026-12-30', amount: 80000 },
  reserveRetained: null,
  reserveYield: 5821,
}
const salary = {
  gross: 400000,
  inss: 0,
  irrf: 0,
  deductions: 0,
  net: 400000,
  workedDays: 30,
  payDate: '2026-12-30',
}

// Mirrors the api response (income.dto.ts) so a contract drift fails here
describe('projection contract', () => {
  it('parses the surplus/yield fields of the projection', () => {
    const parsed = ProjectionSchema.parse({
      memberId: null,
      balanceDate: '2026-12-00',
      emergencyReserve: 500000,
      reserveRule: {
        simulated: true,
        saveSurplus: true,
        cdiAnnualRate: 1490,
        cdiPercentage: 10000,
      },
      months: [
        {
          month: 11,
          year: 2026,
          bills: [],
          billsTotal: 120000,
          hasEstimated: false,
          salary,
          salaryWithoutExtras: salary,
          withExtras: flow,
          withoutExtras: { ...flow, reserveDeposit: null, reserveYield: 0 },
        },
      ],
    })
    expect(parsed.reserveRule.simulated).toBe(true)
    expect(parsed.months[0].withExtras.reserveDeposit).toEqual({
      date: '2026-12-30',
      amount: 80000,
    })
    expect(parsed.months[0].withoutExtras.reserveDeposit).toBeNull()
  })

  it('parses what stayed in the account for the next cycle (PRD reserva-sobra-sem-uso)', () => {
    const month = (retained: unknown) => ({
      month: 11,
      year: 2026,
      bills: [],
      billsTotal: 0,
      hasEstimated: false,
      salary,
      salaryWithoutExtras: salary,
      withExtras: { ...flow, reserveRetained: retained },
      withoutExtras: { ...flow, reserveRetained: null },
    })
    const parsed = ProjectionSchema.parse({
      memberId: null,
      balanceDate: '2026-12-00',
      emergencyReserve: 500000,
      reserveRule: { simulated: true, saveSurplus: true, cdiAnnualRate: null, cdiPercentage: null },
      months: [month({ date: '2026-12-30', amount: 200000, shortfallDate: '2027-01-10' })],
    })
    expect(parsed.months[0].withExtras.reserveRetained).toEqual({
      date: '2026-12-30',
      amount: 200000,
      shortfallDate: '2027-01-10',
    })
    expect(parsed.months[0].withoutExtras.reserveRetained).toBeNull()
  })

  it('rejects a projection without the reserve rule', () => {
    expect(() =>
      ProjectionSchema.parse({
        memberId: null,
        balanceDate: '2026-12-00',
        emergencyReserve: null,
        months: [],
      }),
    ).toThrow(/reserveRule/)
  })

  it('parses the surplus/yield settings', () => {
    const parsed = IncomeSchema.parse({
      settings: {
        memberId: null,
        memberName: null,
        calculateTaxes: true,
        dependents: 0,
        salaryPayDay: null,
        balanceDate: null,
        emergencyReserve: null,
        saveSurplus: true,
        cdiAnnualRate: null,
        cdiPercentage: null,
      },
      salaries: [],
      deductions: [],
      extras: [],
    })
    expect(parsed.settings).toMatchObject({ saveSurplus: true, cdiAnnualRate: null })
  })
})
