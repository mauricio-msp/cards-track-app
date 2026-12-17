import type { ExtraIncomeKind } from '@/db/schema'
import type { TaxSettings } from '@/modules/income/domain/payroll-taxes'
import { type MonthRef, payslipFor, type SalaryVersion } from '@/modules/income/domain/projection'
import { vacationDaysByMonth } from '@/modules/income/domain/vacation'

/**
 * Cash flow by date: one account balance moving through dated receipts (salary on its pay day,
 * vacation 2 days before it starts, 13º and extras on the day informed) and dated bills (card
 * invoices on the card due day, fixed expenses on their due date). A month's money pays whatever
 * is due before the next money arrives — no month-to-month "lag" rule needed.
 */

export type CashEvent = {
  id: string
  date: string // YYYY-MM-DD
  type: 'salary' | 'extra' | 'card' | 'fixed'
  label: string
  amount: number // cents, always positive
  isEstimated?: boolean
  extraKind?: ExtraIncomeKind
}

export type ExtraReceipt = {
  id: string
  kind: ExtraIncomeKind
  description: string | null
  amount: number
  date: string
  /** Vacation period: its days leave the salary of the months they fall in */
  startDate: string | null
  endDate: string | null
}

export type CardBill = MonthRef & { cardId: string; name: string; dueDay: number; amount: number }
/** Partial payment made towards a card invoice (`month`/`year` = the invoice) */
export type InvoicePayment = MonthRef & {
  id: string
  cardId: string
  amount: number
  paidAt: string
}
/** Outflow of a partial invoice payment, dated when it was paid */
export type CardPaymentBill = {
  id: string
  cardId: string
  name: string
  date: string
  amount: number
}
export type FixedBill = {
  fixedExpenseId: string
  name: string
  dueDate: string
  amount: number
  isEstimated: boolean
}

export type SalaryBreakdown = {
  gross: number
  inss: number
  irrf: number
  deductions: number
  net: number
  workedDays: number
  payDate: string
}

export type FlowView = {
  openingBalance: number
  receipts: CashEvent[]
  receiptsTotal: number
  result: number // receipts − bills of the month
  closingBalance: number
  /** Lowest balance reached in the month (after each event) and when */
  lowestBalance: number
  lowestBalanceDate: string | null
}

export type CashflowMonth = MonthRef & {
  bills: CashEvent[]
  billsTotal: number
  hasEstimated: boolean
  /** Salary paid in this month (vacation days already removed) */
  salary: SalaryBreakdown
  /** Full-month salary, used by the scenario without extras (vacation ignored) */
  salaryWithoutExtras: SalaryBreakdown
  withExtras: FlowView
  withoutExtras: FlowView
}

const pad = (value: number) => String(value).padStart(2, '0')
const iso = (year: number, month: number, day: number) => `${year}-${pad(month + 1)}-${pad(day)}`
const lastDayOf = (year: number, month: number) =>
  new Date(Date.UTC(year, month + 1, 0)).getUTCDate()

/** Last Monday–Friday of the month (national holidays are not considered). */
export function lastBusinessDay(year: number, month: number): string {
  let day = lastDayOf(year, month)
  for (;;) {
    const weekday = new Date(Date.UTC(year, month, day)).getUTCDay()
    if (weekday !== 0 && weekday !== 6) return iso(year, month, day)
    day--
  }
}

/** Salary pay date: a fixed day (clamped to month end) or, when null, the last business day. */
export function salaryPayDate(year: number, month: number, payDay: number | null): string {
  return payDay
    ? iso(year, month, Math.min(payDay, lastDayOf(year, month)))
    : lastBusinessDay(year, month)
}

/** Date of an extra income without an explicit day: 13º 1st (Nov) with the salary, 2nd on day 20. */
export function defaultExtraDate(
  kind: ExtraIncomeKind,
  year: number,
  month: number,
  payDay: number | null,
): string {
  if (kind === 'thirteenth') {
    return month === 11 ? iso(year, month, 20) : salaryPayDate(year, month, payDay)
  }
  return iso(year, month, Math.min(15, lastDayOf(year, month)))
}

export type InvoiceGrossTotal = MonthRef & { cardId: string; grossTotal: number }

const monthIndex = ({ month, year }: MonthRef) => year * 12 + month

/**
 * Bank-like credit roll-over for partial payments: when an invoice ends up smaller than
 * what was paid towards it (manual closing moved purchases out, purchase deleted), the
 * excess settles the next invoices of the same card. Within an invoice, older payments
 * are kept and the newest overflow first; a carried piece keeps its payment date (the
 * money left the account then) and gets the id `<payment>-credit-<year>-<month>`.
 * Excess with no later invoice to absorb it is left out.
 */
export function carryPaymentsOverGross(
  payments: InvoicePayment[],
  grossTotals: InvoiceGrossTotal[],
): InvoicePayment[] {
  const result: InvoicePayment[] = []
  const byDate = (a: InvoicePayment, b: InvoicePayment) =>
    a.paidAt === b.paidAt ? a.id.localeCompare(b.id) : a.paidAt < b.paidAt ? -1 : 1

  for (const cardId of new Set(payments.map(p => p.cardId))) {
    const own = payments.filter(p => p.cardId === cardId)
    const gross = new Map(
      grossTotals.filter(g => g.cardId === cardId).map(g => [monthIndex(g), g.grossTotal]),
    )
    const first = Math.min(...own.map(monthIndex))
    const last = Math.max(...own.map(monthIndex), ...gross.keys())

    let carried: (InvoicePayment & { baseId: string })[] = []
    for (let i = first; i <= last; i++) {
      const period = { month: i % 12, year: Math.floor(i / 12) }
      const pieces = [
        ...carried.map(p => ({
          ...p,
          ...period,
          id: `${p.baseId}-credit-${period.year}-${period.month}`,
        })),
        ...own.filter(p => monthIndex(p) === i).map(p => ({ ...p, baseId: p.id })),
      ].sort(byDate)

      let capacity = gross.get(i) ?? 0
      carried = []
      for (const { baseId, ...piece } of pieces) {
        const kept = Math.min(piece.amount, capacity)
        capacity -= kept
        if (kept > 0) result.push({ ...piece, amount: kept })
        if (piece.amount > kept) carried.push({ ...piece, baseId, amount: piece.amount - kept })
      }
    }
  }

  return result
}

/**
 * Splits each member card bill into the partial payments already made towards that
 * invoice (outflows on their own dates) and what is left for the due date, so the
 * month still totals the member share. Payments are taken oldest first and capped at
 * the share: anything above it paid other members' parts, which the projection does
 * not model. Bills fully covered by payments are dropped.
 */
export function allocateInvoicePayments(
  cardBills: CardBill[],
  payments: InvoicePayment[],
): { cardBills: CardBill[]; cardPayments: CardPaymentBill[] } {
  if (payments.length === 0) return { cardBills, cardPayments: [] }

  const ordered = [...payments].sort((a, b) =>
    a.paidAt === b.paidAt ? a.id.localeCompare(b.id) : a.paidAt < b.paidAt ? -1 : 1,
  )
  const cardPayments: CardPaymentBill[] = []

  const netBills = cardBills.map(bill => {
    let remaining = bill.amount
    for (const p of ordered) {
      if (p.cardId !== bill.cardId || p.month !== bill.month || p.year !== bill.year) continue
      const amount = Math.min(p.amount, remaining)
      if (amount <= 0) break
      cardPayments.push({ id: p.id, cardId: p.cardId, name: bill.name, date: p.paidAt, amount })
      remaining -= amount
    }
    return { ...bill, amount: remaining }
  })

  return { cardBills: netBills.filter(bill => bill.amount > 0), cardPayments }
}

export function cardDueDate(bill: CardBill): string {
  return iso(bill.year, bill.month, Math.min(bill.dueDay, lastDayOf(bill.year, bill.month)))
}

const inMonth = (date: string, ref: MonthRef) =>
  date.startsWith(`${ref.year}-${pad(ref.month + 1)}-`)
const sum = (events: CashEvent[]) => events.reduce((total, e) => total + e.amount, 0)

/** Receipts before bills on the same day: money that arrives on a due date can pay it. */
function sortEvents(events: { event: CashEvent; sign: 1 | -1 }[]) {
  return events.sort((a, b) =>
    a.event.date === b.event.date ? b.sign - a.sign : a.event.date < b.event.date ? -1 : 1,
  )
}

function walk(
  opening: number,
  receipts: CashEvent[],
  bills: CashEvent[],
): Omit<FlowView, 'openingBalance' | 'receipts' | 'receiptsTotal' | 'result'> {
  let balance = opening
  let lowestBalance = opening
  let lowestBalanceDate: string | null = null
  const timeline = sortEvents([
    ...receipts.map(event => ({ event, sign: 1 as const })),
    ...bills.map(event => ({ event, sign: -1 as const })),
  ])
  for (const { event, sign } of timeline) {
    balance += sign * event.amount
    if (balance < lowestBalance) {
      lowestBalance = balance
      lowestBalanceDate = event.date
    }
  }
  return { closingBalance: balance, lowestBalance, lowestBalanceDate }
}

/**
 * Month-by-month cash flow from `balanceDate` (exclusive): events on or before it already happened
 * and are reflected in `openingBalance`.
 */
export function buildCashflow(input: {
  months: MonthRef[]
  balanceDate: string
  openingBalance: number
  salaries: SalaryVersion[]
  deductionsTotal: number
  taxes: TaxSettings
  salaryPayDay: number | null
  extras: ExtraReceipt[]
  cardBills: CardBill[]
  /** Partial invoice payments still ahead of the balance date (see allocateInvoicePayments) */
  cardPayments?: CardPaymentBill[]
  fixedBills: FixedBill[]
}): CashflowMonth[] {
  const vacationDays = new Map<string, number>()
  for (const extra of input.extras) {
    if (extra.kind !== 'vacation' || !extra.startDate || !extra.endDate) continue
    for (const [key, days] of vacationDaysByMonth(extra.startDate, extra.endDate)) {
      vacationDays.set(key, (vacationDays.get(key) ?? 0) + days)
    }
  }

  const upcoming = (event: CashEvent) => event.date > input.balanceDate
  let balanceWith = input.openingBalance
  let balanceWithout = input.openingBalance

  return input.months.map(ref => {
    const payDate = salaryPayDate(ref.year, ref.month, input.salaryPayDay)
    const args = [ref.month, ref.year, input.salaries, input.deductionsTotal, input.taxes] as const
    const vacation = payslipFor(...args, vacationDays.get(`${ref.year}-${ref.month}`) ?? 0)
    const regular = payslipFor(...args)
    const salary = { ...vacation, payDate }
    const salaryWithoutExtras = { ...regular, payDate }

    const salaryEvent = (net: number): CashEvent[] =>
      net > 0
        ? [
            {
              id: `salary-${ref.year}-${ref.month}`,
              date: payDate,
              type: 'salary',
              label: 'Salário',
              amount: net,
            },
          ]
        : []

    const extraEvents: CashEvent[] = input.extras
      .filter(extra => inMonth(extra.date, ref))
      .map(extra => ({
        id: extra.id,
        date: extra.date,
        type: 'extra',
        label: extra.description ?? extra.kind,
        amount: extra.amount,
        extraKind: extra.kind,
      }))

    const bills: CashEvent[] = [
      ...input.cardBills
        .filter(bill => bill.month === ref.month && bill.year === ref.year)
        .map(bill => ({
          id: `card-${bill.cardId}-${bill.year}-${bill.month}`,
          date: cardDueDate(bill),
          type: 'card' as const,
          label: bill.name,
          amount: bill.amount,
        })),
      ...(input.cardPayments ?? [])
        .filter(payment => inMonth(payment.date, ref))
        .map(payment => ({
          id: `card-payment-${payment.id}`,
          date: payment.date,
          type: 'card' as const,
          label: `Pagamento antecipado — ${payment.name}`,
          amount: payment.amount,
        })),
      ...input.fixedBills
        .filter(bill => inMonth(bill.dueDate, ref))
        .map(bill => ({
          id: `fixed-${bill.fixedExpenseId}-${bill.dueDate}`,
          date: bill.dueDate,
          type: 'fixed' as const,
          label: bill.name,
          amount: bill.amount,
          isEstimated: bill.isEstimated,
        })),
    ]
      .filter(upcoming)
      .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))

    const receiptsWith = [...salaryEvent(salary.net), ...extraEvents].filter(upcoming)
    const receiptsWithout = salaryEvent(regular.net).filter(upcoming)
    const billsTotal = sum(bills)

    const flow = (opening: number, receipts: CashEvent[]): FlowView => {
      const receiptsTotal = sum(receipts)
      return {
        openingBalance: opening,
        receipts: receipts.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)),
        receiptsTotal,
        result: receiptsTotal - billsTotal,
        ...walk(opening, receipts, bills),
      }
    }

    const withExtras = flow(balanceWith, receiptsWith)
    const withoutExtras = flow(balanceWithout, receiptsWithout)
    balanceWith = withExtras.closingBalance
    balanceWithout = withoutExtras.closingBalance

    return {
      ...ref,
      bills,
      billsTotal,
      hasEstimated: bills.some(b => b.isEstimated),
      salary,
      salaryWithoutExtras,
      withExtras,
      withoutExtras,
    }
  })
}
