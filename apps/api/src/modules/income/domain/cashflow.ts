import type { ExtraIncomeKind } from '@/db/schema'
import type { TaxSettings } from '@/modules/income/domain/payroll-taxes'
import {
  type MonthRef,
  payslipFor,
  type SalaryVersion,
  shiftMonth,
} from '@/modules/income/domain/projection'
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

/** Money taken from the emergency reserve to keep the account from going below zero */
export type ReserveWithdrawal = { eventId: string; date: string; amount: number }
/** What was left in the account and went to the reserve on salary day */
export type ReserveDeposit = { date: string; amount: number }
/**
 * Part of the surplus kept in the account on salary day because the next cycle needs it;
 * `shortfallDate` = day that cycle would reach its deepest shortfall
 */
export type ReserveRetained = { date: string; amount: number; shortfallDate: string | null }

export type FlowView = {
  openingBalance: number
  receipts: CashEvent[]
  receiptsTotal: number
  result: number // receipts − bills of the month
  /** Account balance after the month, shortfalls already covered by the reserve */
  closingBalance: number
  /**
   * Lowest balance reached in the month (after each event, covered by the reserve) and when.
   * Below zero only when the reserve could not cover it: the uncovered shortfall.
   */
  lowestBalance: number
  lowestBalanceDate: string | null
  /** Reserve at the start/end of the month; null = not tracked (not informed or past period) */
  reserveOpening: number | null
  reserveClosing: number | null
  /** Total taken from the reserve in the month */
  reserveUsed: number
  reserveWithdrawals: ReserveWithdrawal[]
  /** Date the reserve ran out in this month, if it did */
  reserveDepletedOn: string | null
  /** What was left in the account and went to the reserve on salary day; null = nothing sent */
  reserveDeposit: ReserveDeposit | null
  /** Part of the surplus kept in the account for the next cycle; null = nothing kept */
  reserveRetained: ReserveRetained | null
  /** Yield credited to the reserve on the last day of the month (0 = not tracked / no rate) */
  reserveYield: number
}

/** How the reserve grows: surplus sent on salary day and the monthly yield. */
export type ReserveRule = {
  /**
   * On salary day, before any money comes in, the positive account balance goes to the reserve,
   * except the part the cycle up to the next salary is short of (it stays in the account)
   */
  saveSurplus: boolean
  /** Monthly yield rate as a fraction (0.0116 = 1.16% a month); 0 = no yield */
  monthlyRate: number
}

const NO_RESERVE_RULE: ReserveRule = { saveSurplus: false, monthlyRate: 0 }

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
 * What is left to pay of each member card bill on its due date: partial payments already made
 * towards that invoice (oldest first, capped at the member share; anything above it paid other
 * members' parts) are taken off. Advance payments are not cash-flow events of their own, so the
 * money they used does not show up. Bills fully covered by payments are dropped.
 */
export function netInvoiceBills(cardBills: CardBill[], payments: InvoicePayment[]): CardBill[] {
  if (payments.length === 0) return cardBills

  const paidByInvoice = new Map<string, number>()
  for (const p of payments) {
    const key = `${p.cardId}-${p.year}-${p.month}`
    paidByInvoice.set(key, (paidByInvoice.get(key) ?? 0) + p.amount)
  }

  return cardBills
    .map(bill => {
      const paid = paidByInvoice.get(`${bill.cardId}-${bill.year}-${bill.month}`) ?? 0
      return { ...bill, amount: Math.max(0, bill.amount - paid) }
    })
    .filter(bill => bill.amount > 0)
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

/**
 * What is missing in the account comes from the emergency reserve, so the account stays at zero
 * instead of going negative. `reserve` null = not tracked: covers without limit. A limited reserve
 * covers until it runs out; the rest stays negative in the account (uncovered shortfall).
 *
 * Coverage happens right after a bill (RF-3): a balance that is already negative when the month
 * opens (shortfall carried from before) is covered together with the next bill and recorded on it.
 */
export function coverShortfall(
  balance: number,
  reserve: number | null,
): { balance: number; reserve: number | null; cover: number } {
  if (balance >= 0) return { balance, reserve, cover: 0 }
  const cover = reserve === null ? -balance : Math.min(-balance, reserve)
  return { balance: balance + cover, reserve: reserve === null ? null : reserve - cover, cover }
}

const HUNDREDTHS_OF_PERCENT = 10000

/**
 * Monthly rate equivalent (compound) to the annual CDI times the share of it the reserve earns,
 * both in hundredths of a percent (1490 = 14.90% a year; 10000 = 100% of the CDI). Gross, no tax.
 */
export function monthlyRateOf(cdiAnnualRate: number | null, cdiPercentage: number | null): number {
  if (!cdiAnnualRate || !cdiPercentage) return 0
  const annual = (cdiAnnualRate / HUNDREDTHS_OF_PERCENT) * (cdiPercentage / HUNDREDTHS_OF_PERCENT)
  return (1 + annual) ** (1 / 12) - 1
}

/**
 * What is left in the account goes to the reserve, except `retain` (what the next cycle needs),
 * which stays in the account. Nothing goes when the account is at zero or short. `reserve` null =
 * not tracked: the deposit is still reported.
 */
export function sweepSurplus(
  balance: number,
  reserve: number | null,
  retain = 0,
): { balance: number; reserve: number | null; deposit: number; retained: number } {
  if (balance <= 0) return { balance, reserve, deposit: 0, retained: 0 }
  const retained = Math.min(balance, Math.max(0, retain))
  const deposit = balance - retained
  return {
    balance: retained,
    reserve: reserve === null ? null : reserve + deposit,
    deposit,
    retained,
  }
}

/**
 * Deepest shortfall of a cycle that starts at zero with only its own receipts, in date order
 * (receipts before bills on the same day): what the account must already hold so the cycle never
 * goes negative. `date` = day of that deepest point; `{ 0, null }` = the cycle pays itself.
 */
export function cycleShortfall(
  receipts: CashEvent[],
  bills: CashEvent[],
): { amount: number; date: string | null } {
  let balance = 0
  let lowest = 0
  let date: string | null = null
  const timeline = sortEvents([
    ...receipts.map(event => ({ event, sign: 1 as const })),
    ...bills.map(event => ({ event, sign: -1 as const })),
  ])
  for (const { event, sign } of timeline) {
    balance += sign * event.amount
    if (balance < lowest) {
      lowest = balance
      date = event.date
    }
  }
  return { amount: Math.max(0, -lowest), date }
}

/**
 * Yield of the month: on the reserve at the start of the month minus what was taken from it in the
 * month (money sent in the month only yields from the next one), rounded to the cent.
 */
export function reserveYield(
  reserveOpening: number | null,
  reserveUsed: number,
  monthlyRate: number,
): number {
  if (reserveOpening === null || monthlyRate <= 0) return 0
  return Math.round(Math.max(0, reserveOpening - reserveUsed) * monthlyRate)
}

type WalkReserve = {
  opening: number | null
  /** Salary day the surplus goes to the reserve; null = not sent this month */
  sweepDate: string | null
  /** What the cycle from salary day to the next salary is short of: it stays in the account */
  retain: { amount: number; date: string | null }
  monthlyRate: number
}

function walk(
  opening: number,
  receipts: CashEvent[],
  bills: CashEvent[],
  { opening: reserveOpening, sweepDate, retain, monthlyRate }: WalkReserve,
): Omit<FlowView, 'openingBalance' | 'receipts' | 'receiptsTotal' | 'result' | 'reserveOpening'> {
  let balance = opening
  let reserve = reserveOpening
  let lowestBalance = opening
  let lowestBalanceDate: string | null = null
  let reserveDepletedOn: string | null = null
  let reserveDeposit: ReserveDeposit | null = null
  let reserveRetained: ReserveRetained | null = null
  let pendingSweep = sweepDate
  const reserveWithdrawals: ReserveWithdrawal[] = []
  const timeline = sortEvents([
    ...receipts.map(event => ({ event, sign: 1 as const })),
    ...bills.map(event => ({ event, sign: -1 as const })),
  ])
  // Emptying the account on purpose is not a squeeze: it stays out of the lowest balance
  const sweep = (date: string) => {
    pendingSweep = null
    const result = sweepSurplus(balance, reserve, retain.amount)
    if (result.deposit > 0) reserveDeposit = { date, amount: result.deposit }
    if (result.retained > 0) {
      reserveRetained = { date, amount: result.retained, shortfallDate: retain.date }
    }
    balance = result.balance
    reserve = result.reserve
  }
  for (const { event, sign } of timeline) {
    // Before any money of salary day comes in (receipts sort first on the same day)
    if (pendingSweep !== null && event.date >= pendingSweep) sweep(pendingSweep)
    balance += sign * event.amount
    // Only a bill can create a shortfall; money coming in never refills the reserve
    if (sign < 0) {
      const covered = coverShortfall(balance, reserve)
      if (covered.cover > 0) {
        reserveWithdrawals.push({ eventId: event.id, date: event.date, amount: covered.cover })
        if (covered.reserve === 0) reserveDepletedOn = event.date
      }
      balance = covered.balance
      reserve = covered.reserve
    }
    if (balance < lowestBalance) {
      lowestBalance = balance
      lowestBalanceDate = event.date
    }
  }
  if (pendingSweep !== null) sweep(pendingSweep)

  const reserveUsed = reserveWithdrawals.reduce((total, w) => total + w.amount, 0)
  const yieldOfMonth = reserveYield(reserveOpening, reserveUsed, monthlyRate)
  return {
    closingBalance: balance,
    lowestBalance,
    lowestBalanceDate,
    reserveClosing: reserve === null ? null : reserve + yieldOfMonth,
    reserveUsed,
    reserveWithdrawals,
    reserveDepletedOn,
    reserveDeposit,
    reserveRetained,
    reserveYield: yieldOfMonth,
  }
}

/** What makes the money that comes in: salary versions, taxes, pay day and extra incomes. */
export type IncomeInput = {
  salaries: SalaryVersion[]
  deductionsTotal: number
  taxes: TaxSettings
  salaryPayDay: number | null
  extras: ExtraReceipt[]
}

type MonthReceipts = {
  salary: SalaryBreakdown
  salaryWithoutExtras: SalaryBreakdown
  /** Salary (vacation days removed) and every extra received in the month */
  withExtras: CashEvent[]
  /** Full-month salary only */
  withoutExtras: CashEvent[]
}

/** Receipts of each month, salary already net of the vacation days that fall in it. */
function receiptsByMonth(input: IncomeInput): (ref: MonthRef) => MonthReceipts {
  const vacationDays = new Map<string, number>()
  for (const extra of input.extras) {
    if (extra.kind !== 'vacation' || !extra.startDate || !extra.endDate) continue
    for (const [key, days] of vacationDaysByMonth(extra.startDate, extra.endDate)) {
      vacationDays.set(key, (vacationDays.get(key) ?? 0) + days)
    }
  }

  return ref => {
    const payDate = salaryPayDate(ref.year, ref.month, input.salaryPayDay)
    const args = [ref.month, ref.year, input.salaries, input.deductionsTotal, input.taxes] as const
    const vacation = payslipFor(...args, vacationDays.get(`${ref.year}-${ref.month}`) ?? 0)
    const regular = payslipFor(...args)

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

    return {
      salary: { ...vacation, payDate },
      salaryWithoutExtras: { ...regular, payDate },
      withExtras: [...salaryEvent(vacation.net), ...extraEvents],
      withoutExtras: salaryEvent(regular.net),
    }
  }
}

/**
 * What the account holds when `month` starts: everything received in the month before it (salary
 * paid at its end, 13th, vacation, other extras). Earlier money is taken as already spent.
 */
export function openingFromPreviousMonth(
  month: MonthRef,
  input: IncomeInput,
): { withExtras: number; withoutExtras: number } {
  const previous = receiptsByMonth(input)(shiftMonth(month, -1))
  return { withExtras: sum(previous.withExtras), withoutExtras: sum(previous.withoutExtras) }
}

/** Card invoices on the card due day and fixed expenses on their due date, as cash-flow bills. */
function billEvents(cardBills: CardBill[], fixedBills: FixedBill[]): CashEvent[] {
  return [
    ...cardBills.map(bill => ({
      id: `card-${bill.cardId}-${bill.year}-${bill.month}`,
      date: cardDueDate(bill),
      type: 'card' as const,
      label: bill.name,
      amount: bill.amount,
    })),
    ...fixedBills.map(bill => ({
      id: `fixed-${bill.fixedExpenseId}-${bill.dueDate}`,
      date: bill.dueDate,
      type: 'fixed' as const,
      label: bill.name,
      amount: bill.amount,
      isEstimated: bill.isEstimated,
    })),
  ]
}

/**
 * Month-by-month cash flow from `balanceDate` (exclusive): events on or before it already happened
 * and are reflected in `openingBalance`.
 */
export function buildCashflow(
  input: IncomeInput & {
    months: MonthRef[]
    balanceDate: string
    openingBalance: number
    /** Opening of the scenario without extras; defaults to `openingBalance` */
    openingBalanceWithoutExtras?: number
    cardBills: CardBill[]
    fixedBills: FixedBill[]
    /**
     * Emergency reserve on `balanceDate`: covers shortfalls until it runs out. null/omitted = not
     * tracked, shortfalls are still covered (shown as taken from the reserve) without a limit.
     */
    reserveBalance?: number | null
    /** Surplus sent on salary day and monthly yield; omitted = neither (reserve only covers) */
    reserveRule?: ReserveRule
  },
): CashflowMonth[] {
  const rule = input.reserveRule ?? NO_RESERVE_RULE
  const receiptsOf = receiptsByMonth(input)
  const upcoming = (date: string) => date > input.balanceDate
  let balanceWith = input.openingBalance
  let balanceWithout = input.openingBalanceWithoutExtras ?? input.openingBalance
  // Each scenario spends its own copy of the reserve; a negative reserve covers nothing
  const reserveBalance = input.reserveBalance == null ? null : Math.max(0, input.reserveBalance)
  let reserveWith = reserveBalance
  let reserveWithout = reserveBalance

  // Every bill given, also past the last month shown: the cycle after it needs them (RF-8)
  const allBills = billEvents(input.cardBills, input.fixedBills)

  return input.months.map(ref => {
    const { salary, salaryWithoutExtras, ...receipts } = receiptsOf(ref)

    const bills = allBills
      .filter(event => inMonth(event.date, ref) && upcoming(event.date))
      .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))

    const receiptsWith = receipts.withExtras.filter(event => upcoming(event.date))
    const receiptsWithout = receipts.withoutExtras.filter(event => upcoming(event.date))
    const billsTotal = sum(bills)

    // Both scenarios share the salary day; months without a salary send nothing
    const sweepDate =
      rule.saveSurplus && salaryWithoutExtras.net > 0 && upcoming(salary.payDate)
        ? salary.payDate
        : null

    // The cycle the surplus would leave for: salary day up to the day before the next salary
    const next = shiftMonth(ref, 1)
    const nextPayDate = salaryPayDate(next.year, next.month, input.salaryPayDay)
    const inCycle = (event: CashEvent) => event.date >= salary.payDate && event.date < nextPayDate
    const cycleBills = sweepDate ? allBills.filter(inCycle) : []
    const nextReceipts = sweepDate ? receiptsOf(next) : null
    const cycleReceipts = (own: CashEvent[], following: CashEvent[]) =>
      [...own, ...following].filter(inCycle)

    const flow = (
      opening: number,
      reserve: number | null,
      receipts: CashEvent[],
      cycle: CashEvent[],
    ): FlowView => {
      const receiptsTotal = sum(receipts)
      return {
        openingBalance: opening,
        receipts: receipts.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)),
        receiptsTotal,
        result: receiptsTotal - billsTotal,
        reserveOpening: reserve,
        ...walk(opening, receipts, bills, {
          opening: reserve,
          sweepDate,
          retain: sweepDate ? cycleShortfall(cycle, cycleBills) : { amount: 0, date: null },
          monthlyRate: rule.monthlyRate,
        }),
      }
    }

    // Each scenario checks the next cycle with its own receipts (RF-6)
    const withExtras = flow(
      balanceWith,
      reserveWith,
      receiptsWith,
      nextReceipts ? cycleReceipts(receipts.withExtras, nextReceipts.withExtras) : [],
    )
    const withoutExtras = flow(
      balanceWithout,
      reserveWithout,
      receiptsWithout,
      nextReceipts ? cycleReceipts(receipts.withoutExtras, nextReceipts.withoutExtras) : [],
    )
    balanceWith = withExtras.closingBalance
    balanceWithout = withoutExtras.closingBalance
    reserveWith = withExtras.reserveClosing
    reserveWithout = withoutExtras.reserveClosing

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
