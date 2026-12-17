import { describe, expect, it } from 'vitest'

import {
  buildCashflow,
  type CashEvent,
  carryPaymentsOverGross,
  coverShortfall,
  cycleShortfall,
  defaultExtraDate,
  type ExtraReceipt,
  lastBusinessDay,
  monthlyRateOf,
  netInvoiceBills,
  openingFromPreviousMonth,
  reserveYield,
  salaryPayDate,
  sweepSurplus,
} from './cashflow'
import { monthSequence, payslipFor } from './projection'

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

describe('coverShortfall — emergency reserve', () => {
  it('leaves a non-negative balance alone', () => {
    expect(coverShortfall(0, 5000)).toEqual({ balance: 0, reserve: 5000, cover: 0 })
    expect(coverShortfall(100, null)).toEqual({ balance: 100, reserve: null, cover: 0 })
  })

  it('takes the whole shortfall from a sufficient reserve, zeroing the account', () => {
    expect(coverShortfall(-1200, 5000)).toEqual({ balance: 0, reserve: 3800, cover: 1200 })
  })

  it('covers until the reserve runs out; the rest stays uncovered', () => {
    expect(coverShortfall(-1200, 500)).toEqual({ balance: -700, reserve: 0, cover: 500 })
    expect(coverShortfall(-1200, 0)).toEqual({ balance: -1200, reserve: 0, cover: 0 })
  })

  it('covers without limit when the reserve is not tracked', () => {
    expect(coverShortfall(-1200, null)).toEqual({ balance: 0, reserve: null, cover: 1200 })
  })
})

describe('buildCashflow — emergency reserve (PRD projecao-reserva-emergencia)', () => {
  // Net salary = gross (no taxes, no deductions), paid on the last business day (29/01/2027)
  const NO_TAX = { calculateTaxes: false, dependents: 0 }
  const fixed = (dueDate: string, amount: number, id = 'f1') => ({
    fixedExpenseId: id,
    name: 'Conta',
    dueDate,
    amount,
    isEstimated: false,
  })
  const run = (
    options: {
      months?: number
      openingBalance?: number
      reserveBalance?: number | null
      gross?: number
      fixedBills?: ReturnType<typeof fixed>[]
      extras?: Parameters<typeof buildCashflow>[0]['extras']
    } = {},
  ) =>
    buildCashflow({
      months: monthSequence(0, 2027, options.months ?? 1),
      balanceDate: '2026-12-31',
      openingBalance: options.openingBalance ?? 50000,
      salaries: [{ grossAmount: options.gross ?? 400000, effectiveMonth: 0, effectiveYear: 2027 }],
      deductionsTotal: 0,
      taxes: NO_TAX,
      salaryPayDay: null,
      extras: options.extras ?? [],
      cardBills: [],
      fixedBills: options.fixedBills ?? [fixed('2027-01-05', 170000)],
      reserveBalance: 'reserveBalance' in options ? options.reserveBalance : 500000,
    })

  it('acceptance case: 1.200 leaves the reserve on day 5 and the salary is fully in the account', () => {
    const [jan] = run()
    const flow = jan.withExtras

    expect(flow.reserveWithdrawals).toEqual([
      { eventId: 'fixed-f1-2027-01-05', date: '2027-01-05', amount: 120000 },
    ])
    expect(flow.reserveUsed).toBe(120000)
    expect(flow.reserveOpening).toBe(500000)
    expect(flow.reserveClosing).toBe(380000)
    expect(flow.closingBalance).toBe(400000)
    // The account never went below zero
    expect(flow.lowestBalance).toBe(0)
    expect(flow.reserveDepletedOn).toBeNull()
    // The month result itself is unchanged: receipts − bills
    expect(flow.result).toBe(400000 - 170000)
  })

  it('carries the remaining reserve (not the shortfall) into the next month', () => {
    const [jan, feb] = run({
      months: 2,
      fixedBills: [fixed('2027-01-05', 170000), fixed('2027-02-05', 450000)],
    })
    expect(feb.withExtras.openingBalance).toBe(jan.withExtras.closingBalance)
    expect(feb.withExtras.reserveOpening).toBe(380000)
    // 4.000 − 4.500 → 500 more from the reserve
    expect(feb.withExtras.reserveUsed).toBe(50000)
    expect(feb.withExtras.reserveClosing).toBe(330000)
  })

  it('leaves what the reserve cannot cover negative, and the salary of the month pays it first', () => {
    const [jan, feb] = run({
      months: 2,
      reserveBalance: 30000,
      fixedBills: [fixed('2027-01-05', 170000), fixed('2027-02-10', 10000)],
    })
    const flow = jan.withExtras
    // 500 in the account + 300 from the reserve → 900 uncovered on day 5
    expect(flow.reserveUsed).toBe(30000)
    expect(flow.reserveClosing).toBe(0)
    expect(flow.reserveDepletedOn).toBe('2027-01-05')
    expect(flow.lowestBalance).toBe(-90000)
    expect(flow.lowestBalanceDate).toBe('2027-01-05')
    // Salary pays the uncovered part first; the reserve is not refilled
    expect(flow.closingBalance).toBe(400000 - 90000)
    expect(feb.withExtras.reserveOpening).toBe(0)
    expect(feb.withExtras.reserveUsed).toBe(0)
    expect(feb.withExtras.reserveDepletedOn).toBeNull()
  })

  it('keeps an uncovered shortfall in the account until money comes in', () => {
    const [jan, feb] = run({
      months: 2,
      reserveBalance: 0,
      gross: 50000,
      fixedBills: [fixed('2027-01-05', 170000)],
    })
    // 500 − 1.700 + 500 (salary) = −700, carried into February
    expect(jan.withExtras.closingBalance).toBe(-70000)
    expect(feb.withExtras.openingBalance).toBe(-70000)
    // February salary pays it back: −700 + 500
    expect(feb.withExtras.closingBalance).toBe(-20000)
    expect(feb.withExtras.reserveUsed).toBe(0)
  })

  it('clears the uncovered shortfall with the next month money, without refilling the reserve', () => {
    const [jan, feb] = run({
      months: 2,
      reserveBalance: 0,
      gross: 100000,
      fixedBills: [fixed('2027-01-05', 170000)],
    })
    // January: 500 − 1.700 + 1.000 = −200 uncovered; February salary: −200 + 1.000 = 800
    expect(jan.withExtras.closingBalance).toBe(-20000)
    expect(feb.withExtras.lowestBalance).toBe(-20000)
    expect(feb.withExtras.closingBalance).toBe(80000)
    expect(feb.withExtras.reserveClosing).toBe(0)
  })

  it('covers a negative opening balance together with the first bill of the month', () => {
    const [jan] = run({
      openingBalance: -10000,
      fixedBills: [fixed('2027-01-05', 20000)],
    })
    // −100 carried + 200 bill → 300 from the reserve, recorded on that bill
    expect(jan.withExtras.reserveWithdrawals).toEqual([
      { eventId: 'fixed-f1-2027-01-05', date: '2027-01-05', amount: 30000 },
    ])
    expect(jan.withExtras.closingBalance).toBe(400000)
  })

  it('treats a negative reserve as empty', () => {
    const [jan] = run({ reserveBalance: -10000 })
    expect(jan.withExtras.reserveOpening).toBe(0)
    expect(jan.withExtras.reserveUsed).toBe(0)
    expect(jan.withExtras.lowestBalance).toBe(-120000)
  })

  it('withdraws once per bill, in timeline order, for bills on the same day', () => {
    const [jan] = run({
      fixedBills: [fixed('2027-01-05', 60000, 'a'), fixed('2027-01-05', 30000, 'b')],
    })
    // 500 − 600 → 100 from the reserve; then − 300 → 300 more
    expect(jan.withExtras.reserveWithdrawals).toEqual([
      { eventId: 'fixed-a-2027-01-05', date: '2027-01-05', amount: 10000 },
      { eventId: 'fixed-b-2027-01-05', date: '2027-01-05', amount: 30000 },
    ])
    expect(jan.withExtras.reserveClosing).toBe(500000 - 40000)
  })

  it('spends a separate reserve per scenario: extras avoid the withdrawal only with extras', () => {
    const [jan] = run({
      extras: [
        {
          id: 'x1',
          kind: 'other',
          description: 'Bônus',
          amount: 200000,
          date: '2027-01-03',
          startDate: null,
          endDate: null,
        },
      ],
    })
    expect(jan.withExtras.reserveUsed).toBe(0)
    expect(jan.withExtras.reserveClosing).toBe(500000)
    expect(jan.withoutExtras.reserveUsed).toBe(120000)
    expect(jan.withoutExtras.reserveClosing).toBe(380000)
  })

  it('without a tracked reserve, covers every shortfall and never goes negative', () => {
    const [jan, feb] = run({
      months: 2,
      reserveBalance: null,
      gross: 50000,
      fixedBills: [fixed('2027-01-05', 170000), fixed('2027-02-05', 170000)],
    })
    for (const flow of [jan.withExtras, feb.withExtras]) {
      expect(flow.lowestBalance).toBeGreaterThanOrEqual(0)
      expect(flow.reserveOpening).toBeNull()
      expect(flow.reserveClosing).toBeNull()
      expect(flow.reserveDepletedOn).toBeNull()
    }
    expect(jan.withExtras.reserveUsed).toBe(120000)
    // February starts with the January salary (500): 1.200 more from the reserve
    expect(feb.withExtras.reserveUsed).toBe(120000)
  })

  it('treats an omitted reserve as not tracked', () => {
    const [jan] = buildCashflow({
      months: monthSequence(0, 2027, 1),
      balanceDate: '2026-12-31',
      openingBalance: 0,
      salaries: [],
      deductionsTotal: 0,
      taxes: NO_TAX,
      salaryPayDay: null,
      extras: [],
      cardBills: [],
      fixedBills: [fixed('2027-01-05', 1000)],
    })
    expect(jan.withExtras.reserveUsed).toBe(1000)
    expect(jan.withExtras.reserveClosing).toBeNull()
    expect(jan.withExtras.closingBalance).toBe(0)
  })
})

describe('netInvoiceBills - advance invoice payments stay out of the flow', () => {
  const dec = { cardId: 'nu', name: 'nubank', dueDay: 10, month: 11, year: 2026 }
  const pay = (id: string, amount: number, paidAt: string) => ({
    id,
    cardId: 'nu',
    month: 11,
    year: 2026,
    amount,
    paidAt,
  })

  it('leaves only what is left of the invoice (PRD: 4.200 - 1.200)', () => {
    expect(
      netInvoiceBills([{ ...dec, amount: 420000 }], [pay('p1', 120000, '2026-11-30')]),
    ).toEqual([{ ...dec, amount: 300000 }])
  })

  it('drops an invoice fully paid in advance (the rest paid other members’ parts)', () => {
    expect(
      netInvoiceBills(
        [{ ...dec, amount: 100000 }],
        [pay('p2', 60000, '2026-12-01'), pay('p1', 80000, '2026-11-28')],
      ),
    ).toEqual([])
  })

  it('ignores payments of invoices without a member bill and other cards', () => {
    expect(
      netInvoiceBills(
        [{ ...dec, amount: 420000 }],
        [
          { ...pay('p1', 1000, '2026-11-30'), cardId: 'pp' },
          { ...pay('p2', 1000, '2026-11-30'), month: 0, year: 2027 },
        ],
      ),
    ).toEqual([{ ...dec, amount: 420000 }])
  })

  it('shows no advance payment as an outflow, only the net invoice on its due date', () => {
    const [m] = buildCashflow({
      months: monthSequence(11, 2026, 1),
      balanceDate: '2026-12-00',
      openingBalance: 0,
      salaries: [SALARY],
      deductionsTotal: 0,
      taxes: ON,
      salaryPayDay: null,
      extras: [],
      cardBills: netInvoiceBills([{ ...dec, amount: 420000 }], [pay('p1', 120000, '2026-12-01')]),
      fixedBills: [],
    })
    expect(m.bills.map(b => [b.id, b.date, b.amount])).toEqual([
      ['card-nu-2026-11', '2026-12-10', 300000],
    ])
  })

  it('leaves the bills untouched without payments', () => {
    const bills = [{ ...dec, amount: 420000 }]
    expect(netInvoiceBills(bills, [])).toBe(bills)
  })
})

describe('openingFromPreviousMonth - the month starts with what came in the month before', () => {
  const income = {
    salaries: [SALARY],
    deductionsTotal: 0,
    taxes: ON,
    salaryPayDay: null,
    extras: [
      {
        id: 'dif',
        kind: 'other' as const,
        description: 'Diferença Convenção',
        amount: 19716,
        date: '2026-11-15',
        startDate: null,
        endDate: null,
      },
      {
        id: 't1',
        kind: 'thirteenth' as const,
        description: '13º - 1ª parcela',
        amount: 387600,
        date: '2026-11-30',
        startDate: null,
        endDate: null,
      },
      {
        id: 'old',
        kind: 'other' as const,
        description: 'Outubro',
        amount: 50000,
        date: '2026-10-15',
        startDate: null,
        endDate: null,
      },
    ],
  }

  it('sums the salary and extras of the previous month (user report: 5.849,84 + 197,16 + 3.876)', () => {
    const net = payslipFor(10, 2026, [SALARY], 0, ON).net
    expect(openingFromPreviousMonth({ month: 11, year: 2026 }, income)).toEqual({
      withExtras: net + 19716 + 387600,
      withoutExtras: net,
    })
  })

  it('crosses the year: January starts with December', () => {
    const net = payslipFor(11, 2026, [SALARY], 0, ON).net
    expect(openingFromPreviousMonth({ month: 0, year: 2027 }, income)).toEqual({
      withExtras: net,
      withoutExtras: net,
    })
  })

  it('takes the vacation days off the previous salary only in the scenario with extras', () => {
    const vacation = {
      id: 'v',
      kind: 'vacation' as const,
      description: null,
      amount: 465200,
      date: '2026-12-14',
      startDate: '2026-12-16',
      endDate: '2026-12-31',
    }
    const withVacation = { ...income, extras: [vacation] }
    const [december] = buildCashflow({
      ...withVacation,
      months: monthSequence(11, 2026, 1),
      balanceDate: '2026-12-00',
      openingBalance: 0,
      cardBills: [],
      fixedBills: [],
    })
    const opening = openingFromPreviousMonth({ month: 0, year: 2027 }, withVacation)
    expect(december.salary.net).toBeLessThan(december.salaryWithoutExtras.net)
    expect(opening.withExtras).toBe(465200 + december.salary.net)
    expect(opening.withoutExtras).toBe(december.salaryWithoutExtras.net)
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

describe('reserve growth helpers (PRD sobra-salario-reserva-rendimento)', () => {
  it('converts the annual CDI share to a compound monthly rate', () => {
    expect(monthlyRateOf(1490, 10000)).toBeCloseTo(0.0116416, 7)
    // 50% of a 14,90% CDI = 7,45% a year
    expect(monthlyRateOf(1490, 5000)).toBeCloseTo(1.0745 ** (1 / 12) - 1, 12)
  })

  it.each([
    [null, 10000],
    [1490, null],
    [0, 10000],
    [1490, 0],
  ])('has no yield without both rates (%o, %o)', (cdi, share) => {
    expect(monthlyRateOf(cdi, share)).toBe(0)
  })

  it('sends only a positive balance to the reserve', () => {
    expect(sweepSurplus(80000, 500000)).toEqual({
      balance: 0,
      reserve: 580000,
      deposit: 80000,
      retained: 0,
    })
    expect(sweepSurplus(0, 500000)).toEqual({
      balance: 0,
      reserve: 500000,
      deposit: 0,
      retained: 0,
    })
    expect(sweepSurplus(-5000, 500000)).toEqual({
      balance: -5000,
      reserve: 500000,
      deposit: 0,
      retained: 0,
    })
    // Not tracked: the deposit is reported, the reserve stays unknown
    expect(sweepSurplus(80000, null)).toEqual({
      balance: 0,
      reserve: null,
      deposit: 80000,
      retained: 0,
    })
  })

  it('yields on the opening reserve minus the withdrawals, rounded to the cent', () => {
    const rate = monthlyRateOf(1490, 10000)
    expect(reserveYield(500000, 0, rate)).toBe(5821)
    expect(reserveYield(500000, 120000, rate)).toBe(Math.round(380000 * rate))
    expect(reserveYield(100000, 150000, rate)).toBe(0)
    expect(reserveYield(null, 0, rate)).toBe(0)
    expect(reserveYield(500000, 0, 0)).toBe(0)
  })
})

describe('buildCashflow — surplus to the reserve and yield (PRD sobra-salario-reserva-rendimento)', () => {
  const NO_TAX = { calculateTaxes: false, dependents: 0 }
  const RATE = monthlyRateOf(1490, 10000)
  const fixed = (dueDate: string, amount: number, id = 'f1') => ({
    fixedExpenseId: id,
    name: 'Conta',
    dueDate,
    amount,
    isEstimated: false,
  })
  const extra = (id: string, date: string, amount: number) => ({
    id,
    kind: 'other' as const,
    description: 'Bônus',
    amount,
    date,
    startDate: null,
    endDate: null,
  })
  // December 2026: salary of 4.000 (gross = net) on day 30
  const run = (
    options: {
      months?: number
      openingBalance?: number
      reserveBalance?: number | null
      gross?: number
      balanceDate?: string
      saveSurplus?: boolean
      monthlyRate?: number
      fixedBills?: ReturnType<typeof fixed>[]
      extras?: ExtraReceipt[]
    } = {},
  ) =>
    buildCashflow({
      months: monthSequence(11, 2026, options.months ?? 1),
      balanceDate: options.balanceDate ?? '2026-12-00',
      openingBalance: options.openingBalance ?? 200000,
      salaries:
        options.gross === 0
          ? []
          : [{ grossAmount: options.gross ?? 400000, effectiveMonth: 11, effectiveYear: 2026 }],
      deductionsTotal: 0,
      taxes: NO_TAX,
      salaryPayDay: 30,
      extras: options.extras ?? [],
      cardBills: [],
      fixedBills: options.fixedBills ?? [fixed('2026-12-10', 120000)],
      reserveBalance: 'reserveBalance' in options ? options.reserveBalance : 500000,
      reserveRule: {
        saveSurplus: options.saveSurplus ?? true,
        monthlyRate: options.monthlyRate ?? RATE,
      },
    })

  it('acceptance case: 800 goes to the reserve before the salary and the reserve yields 58,21', () => {
    const [dec] = run()
    const flow = dec.withExtras

    expect(flow.reserveDeposit).toEqual({ date: '2026-12-30', amount: 80000 })
    expect(flow.reserveYield).toBe(5821)
    expect(flow.closingBalance).toBe(400000)
    expect(flow.reserveOpening).toBe(500000)
    expect(flow.reserveClosing).toBe(585821)
    expect(flow.reserveUsed).toBe(0)
    // Emptying the account on purpose is not the lowest point of the month
    expect(flow.lowestBalance).toBe(80000)
    expect(flow.lowestBalanceDate).toBe('2026-12-10')
    // The month result is unchanged: receipts − bills
    expect(flow.result).toBe(400000 - 120000)
  })

  it('with the surplus option off, the surplus stays in the account and the reserve still yields', () => {
    const [dec] = run({ saveSurplus: false })
    expect(dec.withExtras.reserveDeposit).toBeNull()
    expect(dec.withExtras.closingBalance).toBe(480000)
    expect(dec.withExtras.reserveClosing).toBe(505821)
  })

  it('keeps today behaviour when no rule is given', () => {
    const [dec] = buildCashflow({
      months: monthSequence(11, 2026, 1),
      balanceDate: '2026-12-00',
      openingBalance: 200000,
      salaries: [{ grossAmount: 400000, effectiveMonth: 11, effectiveYear: 2026 }],
      deductionsTotal: 0,
      taxes: NO_TAX,
      salaryPayDay: 30,
      extras: [],
      cardBills: [],
      fixedBills: [fixed('2026-12-10', 120000)],
      reserveBalance: 500000,
    })
    expect(dec.withExtras.reserveDeposit).toBeNull()
    expect(dec.withExtras.reserveYield).toBe(0)
    expect(dec.withExtras.closingBalance).toBe(480000)
    expect(dec.withExtras.reserveClosing).toBe(500000)
  })

  it('sends the surplus before an extra that arrives on salary day', () => {
    const [dec] = run({ extras: [extra('x1', '2026-12-30', 50000)] })
    expect(dec.withExtras.reserveDeposit).toEqual({ date: '2026-12-30', amount: 80000 })
    expect(dec.withExtras.closingBalance).toBe(450000)
    expect(dec.withoutExtras.closingBalance).toBe(400000)
  })

  it('sends nothing while an uncovered shortfall is in the account, then the next surplus', () => {
    const [dec, jan] = run({
      months: 2,
      openingBalance: -100000,
      reserveBalance: 0,
      fixedBills: [],
      monthlyRate: 0,
    })
    expect(dec.withExtras.reserveDeposit).toBeNull()
    expect(dec.withExtras.closingBalance).toBe(300000)
    // January: the 3.000 left from December go to the reserve on salary day
    expect(jan.withExtras.reserveDeposit).toEqual({ date: '2027-01-30', amount: 300000 })
    expect(jan.withExtras.reserveClosing).toBe(300000)
  })

  it('records a withdrawal and a deposit in the same month; the yield skips what was withdrawn', () => {
    const [dec] = run({
      openingBalance: 50000,
      fixedBills: [fixed('2026-12-10', 170000)],
      extras: [extra('x1', '2026-12-20', 30000)],
    })
    const flow = dec.withExtras
    expect(flow.reserveUsed).toBe(120000)
    expect(flow.reserveDeposit).toEqual({ date: '2026-12-30', amount: 30000 })
    const yieldOfMonth = Math.round(380000 * RATE)
    expect(flow.reserveYield).toBe(yieldOfMonth)
    expect(flow.reserveClosing).toBe(500000 - 120000 + 30000 + yieldOfMonth)
    // Without the extra nothing is left on salary day
    expect(dec.withoutExtras.reserveDeposit).toBeNull()
  })

  it('compounds: the next month yields on the reserve the month closed with', () => {
    const [dec, jan] = run({ months: 2, fixedBills: [fixed('2026-12-10', 120000)] })
    expect(jan.withExtras.reserveOpening).toBe(585821)
    expect(jan.withExtras.reserveYield).toBe(Math.round(585821 * RATE))
    // January salary (4.000) left untouched goes to the reserve on its day
    expect(jan.withExtras.reserveDeposit).toEqual({ date: '2027-01-30', amount: 400000 })
    expect(dec.withExtras.reserveClosing).toBe(585821)
  })

  it('without a tracked reserve, reports the deposit but no yield or balance', () => {
    const [dec] = run({ reserveBalance: null })
    expect(dec.withExtras.reserveDeposit).toEqual({ date: '2026-12-30', amount: 80000 })
    expect(dec.withExtras.reserveYield).toBe(0)
    expect(dec.withExtras.reserveClosing).toBeNull()
  })

  it('sends nothing in a month without salary', () => {
    const [dec] = run({ gross: 0 })
    expect(dec.withExtras.reserveDeposit).toBeNull()
    expect(dec.withExtras.closingBalance).toBe(80000)
  })

  it('sends nothing when salary day is already in the opening balance', () => {
    const [dec] = run({ balanceDate: '2026-12-30', fixedBills: [] })
    expect(dec.withExtras.reserveDeposit).toBeNull()
  })

  it('sends the surplus after the last event when salary day has none (vacation all month)', () => {
    // January salary is all vacation: the scenario with extras has no event on or after day 30
    const [dec, jan] = run({
      months: 2,
      extras: [
        {
          id: 'v1',
          kind: 'vacation',
          description: 'Férias',
          amount: 465200,
          date: '2026-12-30',
          startDate: '2027-01-01',
          endDate: '2027-01-30',
        },
      ],
    })
    expect(jan.withExtras.receipts).toEqual([])
    expect(jan.withExtras.reserveDeposit).toEqual({
      date: '2027-01-30',
      amount: dec.withExtras.closingBalance,
    })
    expect(jan.withExtras.closingBalance).toBe(0)
  })

  it('a bill due on salary day above the salary keeps its missing part in the account', () => {
    // PRD reserva-sobra-sem-uso: the bill is in the next cycle, so the 500 it is short stay in the
    // account instead of going to the reserve and coming back the same day
    const [dec] = run({ fixedBills: [fixed('2026-12-10', 120000), fixed('2026-12-30', 450000)] })
    const flow = dec.withExtras
    expect(flow.reserveDeposit).toEqual({ date: '2026-12-30', amount: 30000 })
    expect(flow.reserveRetained).toEqual({
      date: '2026-12-30',
      amount: 50000,
      shortfallDate: '2026-12-30',
    })
    expect(flow.reserveWithdrawals).toEqual([])
    expect(flow.closingBalance).toBe(0)
    expect(flow.reserveYield).toBe(5821)
  })

  it('runs each scenario on its own reserve', () => {
    const [dec] = run({ extras: [extra('x1', '2026-12-05', 100000)] })
    expect(dec.withExtras.reserveDeposit?.amount).toBe(180000)
    expect(dec.withoutExtras.reserveDeposit?.amount).toBe(80000)
    expect(dec.withExtras.reserveClosing).toBe(500000 + 180000 + 5821)
    expect(dec.withoutExtras.reserveClosing).toBe(500000 + 80000 + 5821)
  })
})

describe('cycleShortfall (PRD reserva-sobra-sem-uso)', () => {
  const receipt = (id: string, date: string, amount: number): CashEvent => ({
    id,
    date,
    type: 'salary',
    label: id,
    amount,
  })
  const bill = (id: string, date: string, amount: number): CashEvent => ({
    id,
    date,
    type: 'fixed',
    label: id,
    amount,
  })

  it('is zero when the cycle pays itself', () => {
    expect(
      cycleShortfall([receipt('s', '2026-12-30', 1000000)], [bill('b', '2027-01-05', 600000)]),
    ).toEqual({ amount: 0, date: null })
  })

  it('is the deepest balance of a cycle that starts at zero (acceptance case A)', () => {
    expect(
      cycleShortfall(
        [receipt('s', '2026-12-30', 1000000)],
        [bill('b1', '2027-01-05', 800000), bill('b2', '2027-01-10', 400000)],
      ),
    ).toEqual({ amount: 200000, date: '2027-01-10' })
  })

  it('counts a bill due before an extra arrives, even if the cycle total is positive', () => {
    expect(
      cycleShortfall(
        [receipt('s', '2026-12-30', 100000), receipt('x', '2027-01-20', 50000)],
        [bill('b', '2027-01-05', 120000)],
      ),
    ).toEqual({ amount: 20000, date: '2027-01-05' })
  })

  it('pays a bill with the money that arrives on its own due date', () => {
    expect(
      cycleShortfall([receipt('x', '2027-01-05', 100000)], [bill('b', '2027-01-05', 100000)]),
    ).toEqual({ amount: 0, date: null })
  })
})

describe('sweepSurplus with what the next cycle needs (PRD reserva-sobra-sem-uso)', () => {
  it('keeps the needed part in the account and sends the rest', () => {
    expect(sweepSurplus(900000, 2000000, 200000)).toEqual({
      balance: 200000,
      reserve: 2700000,
      deposit: 700000,
      retained: 200000,
    })
  })

  it('keeps everything when the next cycle needs as much as the surplus or more', () => {
    expect(sweepSurplus(900000, 2000000, 1100000)).toEqual({
      balance: 900000,
      reserve: 2000000,
      deposit: 0,
      retained: 900000,
    })
  })

  it('keeps nothing without a surplus', () => {
    expect(sweepSurplus(-5000, 2000000, 200000)).toEqual({
      balance: -5000,
      reserve: 2000000,
      deposit: 0,
      retained: 0,
    })
  })
})

describe('buildCashflow — only the unused surplus goes to the reserve (PRD reserva-sobra-sem-uso)', () => {
  const NO_TAX = { calculateTaxes: false, dependents: 0 }
  const fixed = (id: string, dueDate: string, amount: number) => ({
    fixedExpenseId: id,
    name: 'Conta',
    dueDate,
    amount,
    isEstimated: false,
  })
  // Salary of 10.000 on day 30; 9.000 left in the account on 30/12 before the salary
  const run = (
    fixedBills: ReturnType<typeof fixed>[],
    options: {
      months?: number
      extras?: ExtraReceipt[]
      monthlyRate?: number
      save?: boolean
    } = {},
  ) =>
    buildCashflow({
      months: monthSequence(11, 2026, options.months ?? 2),
      balanceDate: '2026-12-00',
      openingBalance: 900000,
      salaries: [{ grossAmount: 1000000, effectiveMonth: 11, effectiveYear: 2026 }],
      deductionsTotal: 0,
      taxes: NO_TAX,
      salaryPayDay: 30,
      extras: options.extras ?? [],
      cardBills: [],
      fixedBills,
      reserveBalance: 2000000,
      reserveRule: { saveSurplus: options.save ?? true, monthlyRate: options.monthlyRate ?? 0 },
    })

  it('case A: keeps what January is short and sends the rest', () => {
    const [dec, jan] = run([fixed('f1', '2027-01-05', 800000), fixed('f2', '2027-01-10', 400000)])
    expect(dec.withExtras.reserveDeposit).toEqual({ date: '2026-12-30', amount: 700000 })
    expect(dec.withExtras.reserveRetained).toEqual({
      date: '2026-12-30',
      amount: 200000,
      shortfallDate: '2027-01-10',
    })
    expect(dec.withExtras.closingBalance).toBe(1200000)
    expect(dec.withExtras.reserveClosing).toBe(2700000)
    expect(jan.withExtras.reserveUsed).toBe(0)
    expect(jan.withExtras.lowestBalance).toBe(0)
    expect(jan.withExtras.lowestBalanceDate).toBe('2027-01-10')
  })

  it('case B: sends the whole surplus when January pays itself', () => {
    const [dec] = run([fixed('f1', '2027-01-05', 600000)])
    expect(dec.withExtras.reserveDeposit).toEqual({ date: '2026-12-30', amount: 900000 })
    expect(dec.withExtras.reserveRetained).toBeNull()
  })

  it('case C: keeps the whole surplus and the reserve covers the rest when due', () => {
    const [dec, jan] = run([fixed('f1', '2027-01-05', 1300000), fixed('f2', '2027-01-10', 800000)])
    expect(dec.withExtras.reserveDeposit).toBeNull()
    expect(dec.withExtras.reserveRetained).toEqual({
      date: '2026-12-30',
      amount: 900000,
      shortfallDate: '2027-01-10',
    })
    expect(dec.withExtras.reserveClosing).toBe(2000000)
    expect(jan.withExtras.reserveUsed).toBe(200000)
  })

  it('leaves out of the cycle a bill due on the next salary day', () => {
    const [dec] = run([fixed('f1', '2027-01-30', 1500000)])
    expect(dec.withExtras.reserveRetained).toBeNull()
    expect(dec.withExtras.reserveDeposit?.amount).toBe(900000)
  })

  it('works out each scenario with its own receipts', () => {
    const [dec] = run([fixed('f1', '2027-01-05', 800000), fixed('f2', '2027-01-10', 400000)], {
      extras: [
        {
          id: 'x1',
          kind: 'other',
          description: 'Bônus',
          amount: 300000,
          date: '2027-01-08',
          startDate: null,
          endDate: null,
        },
      ],
    })
    expect(dec.withExtras.reserveRetained).toBeNull()
    expect(dec.withoutExtras.reserveRetained?.amount).toBe(200000)
  })

  it('sees the cycle after the last month shown with the bills it is given', () => {
    const months = run([fixed('f1', '2027-01-05', 800000), fixed('f2', '2027-01-10', 400000)], {
      months: 1,
    })
    expect(months).toHaveLength(1)
    expect(months[0].withExtras.reserveRetained?.amount).toBe(200000)
    expect(months[0].bills).toEqual([])
  })

  it('keeps nothing with the surplus option off', () => {
    const [dec] = run([fixed('f1', '2027-01-05', 1300000)], { save: false })
    expect(dec.withExtras.reserveRetained).toBeNull()
    expect(dec.withExtras.reserveDeposit).toBeNull()
  })

  it('does not yield on what stays in the account', () => {
    const rate = monthlyRateOf(1490, 10000)
    const [dec, jan] = run([fixed('f1', '2027-01-05', 800000), fixed('f2', '2027-01-10', 400000)], {
      monthlyRate: rate,
    })
    const decYield = Math.round(2000000 * rate)
    expect(dec.withExtras.reserveYield).toBe(decYield)
    // Only the 7.000 sent join the reserve; the 2.000 kept in the account never yield
    expect(jan.withExtras.reserveOpening).toBe(2700000 + decYield)
    expect(jan.withExtras.reserveYield).toBe(Math.round((2700000 + decYield) * rate))
  })
})
