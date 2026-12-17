import { describe, expect, it } from 'vitest'

import type { CashEvent, Flow, ProjectionMonth } from '@/features/projection/api/schemas'

import { cashEvents, monthNameOf, summarizeScenario, timeline, toScenarioMonth } from './scenario'

describe('monthNameOf', () => {
  it('names the month of an ISO date in lower case, for running text', () => {
    expect(monthNameOf('2027-01-10')).toBe('janeiro')
    expect(monthNameOf('2026-12-31')).toBe('dezembro')
    expect(monthNameOf('2027-03-01')).toBe('março')
  })
})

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
  reserveOpening: null,
  reserveClosing: null,
  reserveUsed: 0,
  reserveWithdrawals: [],
  reserveDepletedOn: null,
  reserveDeposit: null,
  reserveRetained: null,
  reserveYield: 0,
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
    closingBalance: 854915,
    lowestBalance: 0,
    lowestBalanceDate: '2026-12-15',
    // The account would dip to -500 on 15/12: the reserve covers it and the account stays at 0
    reserveOpening: 300000,
    reserveClosing: 250000,
    reserveUsed: 50000,
    reserveWithdrawals: [{ eventId: 'pp', date: '2026-12-15', amount: 50000 }],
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

// Month that starts with 100, pays 300 on day 5 and 200 on day 10, salary on day 20
const tight = (reserve: Partial<Flow>, closingBalance: number): ProjectionMonth => ({
  ...dec,
  bills: [
    event({ id: 'b1', date: '2026-12-05', amount: 30000 }),
    event({ id: 'b2', date: '2026-12-10', amount: 20000 }),
  ],
  billsTotal: 50000,
  withExtras: flow({
    openingBalance: 10000,
    receipts: [event({ id: 's', date: '2026-12-20', type: 'salary', amount: 100000 })],
    receiptsTotal: 100000,
    result: 50000,
    closingBalance,
    ...reserve,
  }),
})

describe('timeline', () => {
  it('orders events by date with the running balance', () => {
    const rows = cashEvents(timeline(toScenarioMonth(dec, 'with')))
    expect(rows.map(r => [r.id, r.balance])).toEqual([
      ['nu', 992300 - 642469],
      ['v1', 992300 - 642469 + 465200],
      ['pp', 992300 - 642469 + 465200 - 129900],
      ['s', 1002015],
    ])
    expect(rows.every(r => r.fromReserve === 0 && r.uncovered === 0)).toBe(true)
  })

  it('applies the reserve withdrawal of each bill and keeps the account at zero', () => {
    const month = tight(
      {
        reserveOpening: 100000,
        reserveClosing: 60000,
        reserveUsed: 40000,
        reserveWithdrawals: [
          { eventId: 'b1', date: '2026-12-05', amount: 20000 },
          { eventId: 'b2', date: '2026-12-10', amount: 20000 },
        ],
      },
      100000,
    )
    const rows = cashEvents(timeline(toScenarioMonth(month, 'with')))
    expect(rows.map(r => [r.id, r.balance, r.fromReserve, r.uncovered])).toEqual([
      ['b1', 0, 20000, 0],
      ['b2', 0, 20000, 0],
      ['s', 100000, 0, 0],
    ])
  })

  it('marks what the reserve could not cover', () => {
    const month = tight(
      {
        reserveOpening: 5000,
        reserveClosing: 0,
        reserveUsed: 5000,
        reserveWithdrawals: [{ eventId: 'b1', date: '2026-12-05', amount: 5000 }],
        reserveDepletedOn: '2026-12-05',
      },
      65000,
    )
    const rows = cashEvents(timeline(toScenarioMonth(month, 'with')))
    expect(rows.map(r => [r.id, r.balance, r.fromReserve, r.uncovered])).toEqual([
      ['b1', -15000, 5000, 15000],
      ['b2', -35000, 0, 20000],
      ['s', 65000, 0, 0],
    ])
  })
})

describe('summarizeScenario', () => {
  it('totals what came from the reserve and what is left of it', () => {
    const summary = summarizeScenario([toScenarioMonth(dec, 'without')], 584984)
    expect(summary).toMatchObject({
      reserveUsedTotal: 50000,
      reserveMonths: 1,
      reserveFinal: 250000,
      reserveDepletedOn: null,
      uncoveredTotal: 0,
      finalBalance: 854915,
    })
  })

  it('reports nothing from the reserve when the money is enough', () => {
    const summary = summarizeScenario([toScenarioMonth(dec, 'with')], 584984)
    expect(summary).toMatchObject({
      reserveUsedTotal: 0,
      reserveMonths: 0,
      reserveFinal: null,
      uncoveredTotal: 0,
    })
    expect(summary.extrasTotal).toBe(465200)
  })

  it('shows when the reserve runs out and the uncovered total', () => {
    const month = tight(
      {
        reserveOpening: 5000,
        reserveClosing: 0,
        reserveUsed: 5000,
        reserveWithdrawals: [{ eventId: 'b1', date: '2026-12-05', amount: 5000 }],
        reserveDepletedOn: '2026-12-05',
        lowestBalance: -35000,
        lowestBalanceDate: '2026-12-10',
      },
      65000,
    )
    const summary = summarizeScenario([toScenarioMonth(month, 'with')], 100000)
    expect(summary).toMatchObject({
      reserveFinal: 0,
      reserveDepletedOn: '2026-12-05',
      uncoveredTotal: 35000,
      finalBalance: 65000,
    })
  })

  it('sums each new uncovered shortfall across months, even after part was paid back', () => {
    const empty = { reserveOpening: 0, reserveClosing: 0 }
    const first = tight(empty, -40000) // 100 opening, 500 of bills, no salary
    first.withExtras.receipts = []
    first.withExtras.lowestBalance = -40000
    // Next month starts 400 short, gets 50 (still short), then pays 80 more
    const second: ProjectionMonth = {
      ...dec,
      bills: [event({ id: 'b3', date: '2027-01-10', amount: 8000 })],
      billsTotal: 8000,
      withExtras: flow({
        ...empty,
        openingBalance: -40000,
        receipts: [event({ id: 'x', date: '2027-01-05', type: 'extra', amount: 5000 })],
        closingBalance: -43000,
        lowestBalance: -43000,
      }),
    }
    const months = [first, second].map(m => toScenarioMonth(m, 'with'))
    expect(cashEvents(timeline(months[0])).map(e => e.uncovered)).toEqual([20000, 20000])
    expect(cashEvents(timeline(months[1])).map(e => e.uncovered)).toEqual([0, 8000])
    expect(summarizeScenario(months, 0).uncoveredTotal).toBe(48000)
  })

  it('treats a reserve informed as zero as already empty', () => {
    const month = tight(
      {
        reserveOpening: 0,
        reserveClosing: 0,
        lowestBalance: -40000,
        lowestBalanceDate: '2026-12-10',
      },
      60000,
    )
    const summary = summarizeScenario([toScenarioMonth(month, 'with')], 100000)
    expect(summary).toMatchObject({
      reserveFinal: 0,
      reserveDepletedOn: '2026-12-05',
      uncoveredTotal: 40000,
    })
  })

  it('has no remaining reserve nor depletion when it is not tracked', () => {
    const month = tight(
      {
        reserveUsed: 40000,
        reserveWithdrawals: [
          { eventId: 'b1', date: '2026-12-05', amount: 20000 },
          { eventId: 'b2', date: '2026-12-10', amount: 20000 },
        ],
      },
      100000,
    )
    const summary = summarizeScenario([toScenarioMonth(month, 'with')], 100000)
    expect(summary).toMatchObject({
      reserveUsedTotal: 40000,
      reserveMonths: 1,
      reserveFinal: null,
      reserveDepletedOn: null,
      uncoveredTotal: 0,
    })
  })
})

describe('timeline - surplus to the reserve and yield (PRD sobra-salario-reserva-rendimento)', () => {
  // Opening 2.000, bill 1.200 on day 10, 800 to the reserve then salary 4.000 on day 30, yield 58,21
  const acceptance: ProjectionMonth = {
    month: 11,
    year: 2026,
    bills: [event({ id: 'b1', date: '2026-12-10', type: 'fixed', amount: 120000 })],
    billsTotal: 120000,
    hasEstimated: false,
    salary,
    salaryWithoutExtras: salary,
    withExtras: flow({
      openingBalance: 200000,
      receipts: [
        event({ id: 's', date: '2026-12-30', type: 'salary', label: 'Salário', amount: 400000 }),
      ],
      receiptsTotal: 400000,
      result: 280000,
      closingBalance: 400000,
      lowestBalance: 80000,
      reserveOpening: 500000,
      reserveClosing: 585821,
      reserveDeposit: { date: '2026-12-30', amount: 80000 },
      reserveYield: 5821,
    }),
    withoutExtras: flow({}),
  }

  it('puts the deposit before the salary and the yield on the last day', () => {
    const month = toScenarioMonth(acceptance, 'with')
    const rows = timeline(month)
    expect(rows.map(r => [r.kind, r.date, r.amount])).toEqual([
      ['cash', '2026-12-10', 120000],
      ['deposit', '2026-12-30', 80000],
      ['cash', '2026-12-30', 400000],
      ['yield', '2026-12-31', 5821],
    ])
    const deposit = rows[1]
    expect(deposit.kind === 'deposit' && deposit.balance).toBe(0)
    // The last account balance matches the closing balance from the api
    expect(cashEvents(rows).at(-1)?.balance).toBe(month.closingBalance)
    expect(month.reserveDeposit).toEqual({ date: '2026-12-30', amount: 80000 })
    expect(month.reserveYield).toBe(5821)
  })

  it('sends the deposit after the last event when nothing happens on or after salary day', () => {
    const month = toScenarioMonth(
      {
        ...acceptance,
        withExtras: flow({
          openingBalance: 200000,
          closingBalance: 80000,
          reserveDeposit: { date: '2026-12-30', amount: 80000 },
        }),
      },
      'with',
    )
    const rows = timeline(month)
    expect(rows.map(r => r.kind)).toEqual(['cash', 'deposit'])
    expect(rows.at(-1)).toMatchObject({ kind: 'deposit', balance: 0 })
  })

  it('sends the deposit before a bill due on salary day, like the api walk', () => {
    // No receipt that day: 1.500 go to the reserve, the 500 the bill needs stay and pay it
    const month = toScenarioMonth(
      {
        ...acceptance,
        bills: [event({ id: 'b2', date: '2026-12-30', type: 'fixed', amount: 50000 })],
        billsTotal: 50000,
        withExtras: flow({
          openingBalance: 200000,
          closingBalance: 0,
          reserveDeposit: { date: '2026-12-30', amount: 150000 },
          reserveRetained: { date: '2026-12-30', amount: 50000, shortfallDate: '2026-12-30' },
        }),
      },
      'with',
    )
    const rows = timeline(month)
    expect(rows.map(r => r.kind)).toEqual(['deposit', 'cash'])
    expect(rows[0]).toMatchObject({
      kind: 'deposit',
      amount: 150000,
      retained: 50000,
      balance: 50000,
    })
    expect(rows[1]).toMatchObject({ id: 'b2', balance: 0, fromReserve: 0, uncovered: 0 })
  })

  describe('what stays in the account for the next cycle (PRD reserva-sobra-sem-uso)', () => {
    // 9.000 left on 30/12; January is 2.000 short with the December salary alone
    const salaryDay = event({
      id: 's',
      date: '2026-12-30',
      type: 'salary',
      label: 'Salário',
      amount: 1000000,
    })
    const retainedMonth = (overrides: Partial<Flow>): ProjectionMonth => ({
      ...acceptance,
      bills: [],
      billsTotal: 0,
      withExtras: flow({
        openingBalance: 900000,
        receipts: [salaryDay],
        receiptsTotal: 1000000,
        result: 1000000,
        ...overrides,
      }),
    })

    it('sends only the unused part and keeps the rest in the account', () => {
      const month = toScenarioMonth(
        retainedMonth({
          closingBalance: 1200000,
          reserveDeposit: { date: '2026-12-30', amount: 700000 },
          reserveRetained: { date: '2026-12-30', amount: 200000, shortfallDate: '2027-01-10' },
        }),
        'with',
      )
      expect(month.reserveRetained).toEqual({
        date: '2026-12-30',
        amount: 200000,
        shortfallDate: '2027-01-10',
      })
      const rows = timeline(month)
      expect(rows[0]).toEqual({
        kind: 'deposit',
        date: '2026-12-30',
        amount: 700000,
        retained: 200000,
        shortfallDate: '2027-01-10',
        balance: 200000,
      })
      expect(cashEvents(rows).at(-1)?.balance).toBe(month.closingBalance)
    })

    it('shows the salary-day item when everything stays in the account', () => {
      const month = toScenarioMonth(
        retainedMonth({
          closingBalance: 1900000,
          reserveRetained: { date: '2026-12-30', amount: 900000, shortfallDate: '2027-01-10' },
        }),
        'with',
      )
      const rows = timeline(month)
      expect(rows[0]).toMatchObject({
        kind: 'deposit',
        amount: 0,
        retained: 900000,
        balance: 900000,
      })
      expect(cashEvents(rows).at(-1)?.balance).toBe(month.closingBalance)
    })

    it('carries no retention on a plain deposit', () => {
      const rows = timeline(toScenarioMonth(acceptance, 'with'))
      expect(rows[1]).toMatchObject({ kind: 'deposit', retained: 0, shortfallDate: null })
    })

    it('leaves what stayed in the account out of the period deposits', () => {
      const months = [
        retainedMonth({
          reserveRetained: { date: '2026-12-30', amount: 900000, shortfallDate: '2027-01-10' },
        }),
        retainedMonth({
          reserveDeposit: { date: '2026-12-30', amount: 700000 },
          reserveRetained: { date: '2026-12-30', amount: 200000, shortfallDate: '2027-01-10' },
        }),
      ].map(m => toScenarioMonth(m, 'with'))
      const summary = summarizeScenario(months, 1000000)
      // Only the 7.000 sent count; the 9.000 + 2.000 kept in the account do not
      expect(summary.depositTotal).toBe(700000)
      expect(summary.depositMonths).toBe(1)
    })
  })

  it('has no deposit or yield items when nothing was sent or earned', () => {
    const rows = timeline(toScenarioMonth(dec, 'with'))
    expect(rows.every(r => r.kind === 'cash')).toBe(true)
  })

  it('sums deposits, months with deposit and yield over the period', () => {
    const months = [
      acceptance,
      {
        ...acceptance,
        month: 0,
        year: 2027,
        withExtras: flow({ reserveDeposit: null, reserveYield: 6820 }),
      },
      {
        ...acceptance,
        month: 1,
        year: 2027,
        withExtras: flow({
          reserveDeposit: { date: '2027-02-26', amount: 50000 },
          reserveYield: 0,
        }),
      },
    ].map(m => toScenarioMonth(m, 'with'))
    const summary = summarizeScenario(months, 400000)
    expect(summary.depositTotal).toBe(130000)
    expect(summary.depositMonths).toBe(2)
    expect(summary.yieldTotal).toBe(5821 + 6820)
  })
})
