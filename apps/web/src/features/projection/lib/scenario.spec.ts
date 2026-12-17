import { describe, expect, it } from 'vitest'

import type { CashEvent, Flow, ProjectionMonth } from '@/features/projection/api/schemas'

import { summarizeScenario, timeline, toScenarioMonth } from './scenario'

const event = (overrides: Partial<CashEvent>): CashEvent => ({
  id: 'e',
  date: '2026-12-01',
  type: 'card',
  label: 'x',
  amount: 0,
  ...overrides,
})

const salary = {
  gross: 771326,
  inss: 88138,
  irrf: 97004,
  deductions: 1200,
  net: 584984,
  workedDays: 30,
  payDate: '2026-12-31',
}

const flow = (overrides: Partial<Flow>): Flow => ({
  openingBalance: 0,
  receipts: [],
  receiptsTotal: 0,
  result: 0,
  closingBalance: 0,
  lowestBalance: 0,
  lowestBalanceDate: null,
  ...overrides,
})

// Real December: November money (9.923) pays early bills; vacation and 13º arrive mid-month
const dec: ProjectionMonth = {
  month: 11,
  year: 2026,
  bills: [
    event({ id: 'nu', date: '2026-12-02', label: 'nubank', amount: 642469 }),
    event({ id: 'pp', date: '2026-12-15', label: 'picpay', amount: 129900 }),
  ],
  billsTotal: 772369,
  hasEstimated: true,
  salary,
  salaryWithoutExtras: salary,
  withExtras: flow({
    openingBalance: 992300,
    receipts: [
      event({ id: 'v1', date: '2026-12-14', type: 'extra', label: 'Férias', amount: 465200 }),
      event({ id: 's', date: '2026-12-31', type: 'salary', label: 'Salário', amount: 316884 }),
    ],
    receiptsTotal: 782084,
    result: 9715,
    closingBalance: 1002015,
    lowestBalance: 349831,
    lowestBalanceDate: '2026-12-02',
  }),
  withoutExtras: flow({
    openingBalance: 992300,
    receipts: [event({ id: 's', date: '2026-12-31', type: 'salary', amount: 584984 })],
    receiptsTotal: 584984,
    result: -187385,
    closingBalance: 804915,
    lowestBalance: -50000,
    lowestBalanceDate: '2026-12-15',
  }),
}

describe('toScenarioMonth', () => {
  it('picks the flow of the scenario and totals the extras', () => {
    expect(toScenarioMonth(dec, 'with')).toMatchObject({
      openingBalance: 992300,
      extrasTotal: 465200,
      billsTotal: 772369,
      closingBalance: 1002015,
    })
    expect(toScenarioMonth(dec, 'without')).toMatchObject({ extrasTotal: 0, result: -187385 })
  })
})

describe('timeline', () => {
  it('orders events by date with the running balance', () => {
    const rows = timeline(toScenarioMonth(dec, 'with'))
    expect(rows.map(r => [r.id, r.balance])).toEqual([
      ['nu', 992300 - 642469],
      ['v1', 992300 - 642469 + 465200],
      ['pp', 992300 - 642469 + 465200 - 129900],
      ['s', 1002015],
    ])
  })
})

describe('summarizeScenario', () => {
  it('flags the month whose balance dips below zero', () => {
    const summary = summarizeScenario([toScenarioMonth(dec, 'without')], 584984)
    expect(summary.shortfallMonth?.lowestBalanceDate).toBe('2026-12-15')
    expect(summary.shortfallMonths).toBe(1)
    expect(summary.finalBalance).toBe(804915)
  })

  it('has no shortfall when the balance never goes negative', () => {
    const summary = summarizeScenario([toScenarioMonth(dec, 'with')], 584984)
    expect(summary.shortfallMonth).toBeNull()
    expect(summary.extrasTotal).toBe(465200)
  })
})
