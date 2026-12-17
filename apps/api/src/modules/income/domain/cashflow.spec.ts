import { describe, expect, it } from 'vitest'

import {
  allocateInvoicePayments,
  buildCashflow,
  carryPaymentsOverGross,
  defaultExtraDate,
  lastBusinessDay,
  salaryPayDate,
} from './cashflow'
import { monthSequence } from './projection'

const SALARY = { grossAmount: 771326, effectiveMonth: 0, effectiveYear: 2026 }
const ON = { calculateTaxes: true, dependents: 0 }

describe('pay dates', () => {
  it('finds the last business day (weekends skipped)', () => {
    expect(lastBusinessDay(2026, 11)).toBe('2026-12-31') // Thursday
    expect(lastBusinessDay(2027, 0)).toBe('2027-01-29') // 30/31 are Sat/Sun
    expect(salaryPayDate(2027, 1, 30)).toBe('2027-02-28') // fixed day clamped
  })

  it('defaults the 13º: 1st with the salary, 2nd on day 20', () => {
    expect(defaultExtraDate('thirteenth', 2026, 10, null)).toBe('2026-11-30')
    expect(defaultExtraDate('thirteenth', 2026, 11, null)).toBe('2026-12-20')
  })
})

describe('buildCashflow — real December', () => {
  // On 02/12 the account holds what came at the end of November (salary + 13º 1st installment)
  const [dec, jan] = buildCashflow({
    months: monthSequence(11, 2026, 2),
    balanceDate: '2026-12-02',
    openingBalance: 992300,
    salaries: [SALARY],
    deductionsTotal: 1200,
    taxes: ON,
    salaryPayDay: null,
    extras: [
      {
        id: 'v1',
        kind: 'vacation',
        description: 'Férias',
        amount: 465200,
        date: '2026-12-14',
        startDate: '2026-12-16',
        endDate: '2026-12-31',
      },
      {
        id: 't2',
        kind: 'thirteenth',
        description: '13º — 2ª parcela',
        amount: 200521,
        date: '2026-12-18',
        startDate: null,
        endDate: null,
      },
    ],
    cardBills: [
      { cardId: 'nu', name: 'nubank', dueDay: 5, month: 11, year: 2026, amount: 642469 },
      { cardId: 'pp', name: 'picpay', dueDay: 8, month: 11, year: 2026, amount: 129900 },
      { cardId: 'dg', name: 'digio', dueDay: 15, month: 11, year: 2026, amount: 28109 },
      { cardId: 'it', name: 'itaú', dueDay: 20, month: 11, year: 2026, amount: 107095 },
      { cardId: 'nu', name: 'nubank', dueDay: 5, month: 0, year: 2027, amount: 400000 },
    ],
    fixedBills: [
      {
        fixedExpenseId: 'f1',
        name: 'Financiamento',
        dueDate: '2026-12-07',
        amount: 208084,
        isEstimated: true,
      },
      {
        fixedExpenseId: 'f1',
        name: 'Financiamento',
        dueDate: '2027-01-07',
        amount: 208084,
        isEstimated: true,
      },
    ],
  })

  it('pays early December bills with November money and later ones with December receipts', () => {
    const flow = dec.withExtras
    expect(flow.openingBalance).toBe(992300)
    // 05/12 nubank, 07/12 financing, 08/12 picpay leave 11.847 → lowest point before vacation money
    expect(flow.lowestBalance).toBe(992300 - 642469 - 208084 - 129900)
    expect(flow.lowestBalanceDate).toBe('2026-12-08')
    expect(flow.receipts.map(r => r.id)).toEqual(['v1', 't2', 'salary-2026-11'])
    expect(dec.salary).toMatchObject({ workedDays: 14, net: 316884, payDate: '2026-12-31' })
  })

  it('carries the December 31 salary into January', () => {
    expect(jan.withExtras.openingBalance).toBe(dec.withExtras.closingBalance)
    expect(dec.withExtras.closingBalance).toBe(
      992300 + 465200 + 200521 + 316884 - (642469 + 129900 + 28109 + 107095 + 208084),
    )
  })

  it('ignores extras and vacation in the scenario without them', () => {
    expect(dec.withoutExtras.receipts.map(r => r.id)).toEqual(['salary-2026-11'])
    expect(dec.salaryWithoutExtras.net).toBe(584984)
  })

  it('skips events already reflected in the opening balance', () => {
    const [m] = buildCashflow({
      months: monthSequence(11, 2026, 1),
      balanceDate: '2026-12-10',
      openingBalance: 100,
      salaries: [SALARY],
      deductionsTotal: 0,
      taxes: ON,
      salaryPayDay: null,
      extras: [],
      cardBills: [{ cardId: 'nu', name: 'nubank', dueDay: 5, month: 11, year: 2026, amount: 999 }],
      fixedBills: [],
    })
    expect(m.bills).toEqual([])
  })
})

describe('allocateInvoicePayments — partial invoice payments', () => {
  const dec = { cardId: 'nu', name: 'nubank', dueDay: 10, month: 11, year: 2026 }
  const pay = (id: string, amount: number, paidAt: string) => ({
    id,
    cardId: 'nu',
    month: 11,
    year: 2026,
    amount,
    paidAt,
  })

  it('turns the payment into an outflow on its date and nets the bill (PRD: 4.200 − 1.200)', () => {
    const result = allocateInvoicePayments(
      [{ ...dec, amount: 420000 }],
      [pay('p1', 120000, '2026-11-30')],
    )
    expect(result.cardBills).toEqual([{ ...dec, amount: 300000 }])
    expect(result.cardPayments).toEqual([
      { id: 'p1', cardId: 'nu', name: 'nubank', date: '2026-11-30', amount: 120000 },
    ])
  })

  it('caps payments at the member share (the rest paid other members’ parts)', () => {
    const result = allocateInvoicePayments(
      [{ ...dec, amount: 100000 }],
      [pay('p2', 60000, '2026-12-01'), pay('p1', 80000, '2026-11-28')],
    )
    // oldest first: 800 then only 200 of the 600 fit the 1.000 share
    expect(result.cardPayments.map(p => [p.id, p.amount])).toEqual([
      ['p1', 80000],
      ['p2', 20000],
    ])
    expect(result.cardBills).toEqual([])
  })

  it('ignores payments of invoices without a member bill and other cards', () => {
    const result = allocateInvoicePayments(
      [{ ...dec, amount: 420000 }],
      [
        { ...pay('p1', 1000, '2026-11-30'), cardId: 'pp' },
        { ...pay('p2', 1000, '2026-11-30'), month: 0, year: 2027 },
      ],
    )
    expect(result.cardBills).toEqual([{ ...dec, amount: 420000 }])
    expect(result.cardPayments).toEqual([])
  })

  it('keeps the month total equal to the gross bill in the cash flow', () => {
    const { cardBills, cardPayments } = allocateInvoicePayments(
      [{ ...dec, amount: 420000 }],
      [pay('p1', 120000, '2026-12-05')],
    )
    const [m] = buildCashflow({
      months: monthSequence(11, 2026, 1),
      balanceDate: '2026-12-01',
      openingBalance: 0,
      salaries: [SALARY],
      deductionsTotal: 0,
      taxes: ON,
      salaryPayDay: null,
      extras: [],
      cardBills,
      cardPayments,
      fixedBills: [],
    })
    expect(m.bills.map(b => [b.id, b.date, b.label, b.amount])).toEqual([
      ['card-payment-p1', '2026-12-05', 'Pagamento antecipado — nubank', 120000],
      ['card-nu-2026-11', '2026-12-10', 'nubank', 300000],
    ])
    expect(m.bills.reduce((t, b) => t + b.amount, 0)).toBe(420000)
  })

  const flowOf = (balanceDate: string, months: number, paidAt: string) => {
    const { cardBills, cardPayments } = allocateInvoicePayments(
      [{ ...dec, amount: 420000 }],
      [pay('p1', 120000, paidAt)],
    )
    return buildCashflow({
      months: monthSequence(10, 2026, months),
      balanceDate,
      openingBalance: 0,
      salaries: [SALARY],
      deductionsTotal: 0,
      taxes: ON,
      salaryPayDay: null,
      extras: [],
      cardBills,
      cardPayments,
      fixedBills: [],
    })
  }

  it('skips a payment already in the opening balance but keeps the invoice net', () => {
    // paid 25/11, balance taken on 28/11 → the 1.200 left the account before the balance
    const [, december] = flowOf('2026-11-28', 2, '2026-11-25')
    expect(december.bills.map(b => [b.id, b.amount])).toEqual([['card-nu-2026-11', 300000]])
    const [november] = flowOf('2026-11-28', 2, '2026-11-25')
    expect(november.bills).toEqual([])
  })

  it('places a payment made the month before the due date in that earlier month', () => {
    // paid 25/11 towards the December invoice (due 10/12)
    const [november, december] = flowOf('2026-11-01', 2, '2026-11-25')
    expect(november.bills.map(b => [b.date, b.amount])).toEqual([['2026-11-25', 120000]])
    expect(december.bills.map(b => [b.date, b.amount])).toEqual([['2026-12-10', 300000]])
  })

  it('leaves the cash flow untouched without payments', () => {
    const bills = [{ ...dec, amount: 420000 }]
    expect(allocateInvoicePayments(bills, [])).toEqual({ cardBills: bills, cardPayments: [] })
  })
})

describe('carryPaymentsOverGross — credit roll-over (QA BUG-02)', () => {
  const pay = (id: string, amount: number, month: number, year: number, paidAt = '2026-12-02') => ({
    id,
    cardId: 'nu',
    month,
    year,
    amount,
    paidAt,
  })

  it('moves what was paid beyond the invoice to the next one, keeping the payment date', () => {
    // paid 1.500 on December; a manual closing left December with 1.200
    const result = carryPaymentsOverGross(
      [pay('p1', 150000, 11, 2026)],
      [
        { cardId: 'nu', month: 11, year: 2026, grossTotal: 120000 },
        { cardId: 'nu', month: 0, year: 2027, grossTotal: 300000 },
      ],
    )
    expect(result).toEqual([
      pay('p1', 120000, 11, 2026),
      { ...pay('p1-credit-2027-0', 30000, 0, 2027) },
    ])
  })

  it('keeps payments that fit their invoice untouched', () => {
    const payments = [pay('p1', 120000, 11, 2026)]
    expect(
      carryPaymentsOverGross(payments, [
        { cardId: 'nu', month: 11, year: 2026, grossTotal: 420000 },
      ]),
    ).toEqual(payments)
  })

  it('splits the newest payment first when the invoice shrank', () => {
    const result = carryPaymentsOverGross(
      [pay('old', 80000, 11, 2026, '2026-11-28'), pay('new', 70000, 11, 2026, '2026-12-01')],
      [
        { cardId: 'nu', month: 11, year: 2026, grossTotal: 120000 },
        { cardId: 'nu', month: 0, year: 2027, grossTotal: 300000 },
      ],
    )
    expect(result.map(p => [p.id, p.month, p.amount, p.paidAt])).toEqual([
      ['old', 11, 80000, '2026-11-28'],
      ['new', 11, 40000, '2026-12-01'],
      ['new-credit-2027-0', 0, 30000, '2026-12-01'],
    ])
  })

  it('leaves the excess out when no later invoice exists to absorb it', () => {
    const result = carryPaymentsOverGross(
      [pay('p1', 150000, 11, 2026)],
      [{ cardId: 'nu', month: 11, year: 2026, grossTotal: 120000 }],
    )
    expect(result).toEqual([pay('p1', 120000, 11, 2026)])
  })

  it('does not mix cards', () => {
    const result = carryPaymentsOverGross(
      [pay('p1', 150000, 11, 2026)],
      [
        { cardId: 'nu', month: 11, year: 2026, grossTotal: 120000 },
        { cardId: 'other', month: 0, year: 2027, grossTotal: 300000 },
      ],
    )
    expect(result).toEqual([pay('p1', 120000, 11, 2026)])
  })
})
