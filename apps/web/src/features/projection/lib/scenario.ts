import {
  type CashEvent,
  EXTRA_INCOME_LABELS,
  type ProjectionMonth,
  type ReserveDeposit,
  type ReserveRetained,
  type ReserveWithdrawal,
} from '@/features/projection/api/schemas'
import { MONTHS } from '@/helpers/months'

export const SCENARIOS = ['with', 'without'] as const
export type Scenario = (typeof SCENARIOS)[number]

export type ScenarioMonth = {
  month: number
  year: number
  openingBalance: number
  receipts: CashEvent[]
  receiptsTotal: number
  /** Extra incomes (vacation, 13º, …) among the receipts of this scenario */
  extrasTotal: number
  bills: CashEvent[]
  billsTotal: number
  result: number // receipts - bills of the month
  /** Money really in the account after the reserve covered what it could */
  closingBalance: number
  lowestBalance: number
  lowestBalanceDate: string | null
  hasEstimated: boolean
  /** Emergency reserve at the start/end of the month; null = not tracked (no limit) */
  reserveOpening: number | null
  reserveClosing: number | null
  reserveUsed: number
  reserveWithdrawals: ReserveWithdrawal[]
  reserveDepletedOn: string | null
  /** Shortfall the reserve could not cover, still in the account at the end (<= 0) */
  uncovered: number
  /** What was left in the account and went to the reserve on salary day */
  reserveDeposit: ReserveDeposit | null
  /** Part of the surplus kept in the account on salary day for the next cycle */
  reserveRetained: ReserveRetained | null
  /** Yield credited to the reserve on the last day of the month */
  reserveYield: number
}

export function toScenarioMonth(month: ProjectionMonth, scenario: Scenario): ScenarioMonth {
  const flow = scenario === 'with' ? month.withExtras : month.withoutExtras
  return {
    month: month.month,
    year: month.year,
    openingBalance: flow.openingBalance,
    receipts: flow.receipts,
    receiptsTotal: flow.receiptsTotal,
    extrasTotal: flow.receipts.filter(r => r.type === 'extra').reduce((t, r) => t + r.amount, 0),
    bills: month.bills,
    billsTotal: month.billsTotal,
    result: flow.result,
    closingBalance: flow.closingBalance,
    lowestBalance: flow.lowestBalance,
    lowestBalanceDate: flow.lowestBalanceDate,
    hasEstimated: month.hasEstimated,
    reserveOpening: flow.reserveOpening,
    reserveClosing: flow.reserveClosing,
    reserveUsed: flow.reserveUsed,
    reserveWithdrawals: flow.reserveWithdrawals,
    reserveDepletedOn: flow.reserveDepletedOn,
    uncovered: Math.min(0, flow.closingBalance),
    reserveDeposit: flow.reserveDeposit,
    reserveRetained: flow.reserveRetained,
    reserveYield: flow.reserveYield,
  }
}

export type TimelineEvent = CashEvent & {
  kind: 'cash'
  sign: 1 | -1
  /** Account balance after the event (and after the reserve covered it) */
  balance: number
  /** Taken from the reserve to pay this bill */
  fromReserve: number
  /** Part of this bill nobody covered: it leaves the account negative */
  uncovered: number
}

/** Month name of an ISO date in lower case, for running text ("pra cobrir janeiro"). */
export function monthNameOf(iso: string): string {
  return MONTHS[Number(iso.slice(5, 7)) - 1].toLowerCase()
}

/** Display name of a receipt or bill: invoices get "Fatura", unnamed extras their kind. */
export function eventLabel(event: CashEvent): string {
  if (event.type === 'extra' && event.extraKind && event.label === event.extraKind) {
    return EXTRA_INCOME_LABELS[event.extraKind]
  }
  return event.type === 'card' ? `Fatura ${event.label}` : event.label
}

/**
 * Salary day, before the money of that day comes in: `amount` went to the reserve (0 = nothing),
 * `retained` stayed in the account for the cycle up to the next salary (0 = nothing)
 */
export type TimelineDeposit = {
  kind: 'deposit'
  date: string
  amount: number
  retained: number
  /** Day the next cycle would be short of the retained money; null = nothing retained */
  shortfallDate: string | null
  balance: number
}
/** The reserve yield of the month, on its last day: the account balance does not change */
export type TimelineYield = { kind: 'yield'; date: string; amount: number }
export type TimelineItem = TimelineEvent | TimelineDeposit | TimelineYield

const pad = (value: number) => String(value).padStart(2, '0')
const lastDayIso = (year: number, month: number) =>
  `${year}-${pad(month + 1)}-${pad(new Date(Date.UTC(year, month + 1, 0)).getUTCDate())}`

/**
 * Receipts, bills, the surplus sent to the reserve and the yield, in date order, with the account
 * balance after each one (detail timeline). Mirrors the api walk: the deposit comes before the
 * first event on or after salary day, so the last balance equals the month closing balance.
 */
export function timeline(month: ScenarioMonth): TimelineItem[] {
  const events = [
    ...month.receipts.map(event => ({ ...event, sign: 1 as const })),
    ...month.bills.map(event => ({ ...event, sign: -1 as const })),
  ].sort((a, b) => (a.date === b.date ? b.sign - a.sign : a.date < b.date ? -1 : 1))

  const withdrawals = new Map<string, number>()
  for (const w of month.reserveWithdrawals) {
    withdrawals.set(w.eventId, (withdrawals.get(w.eventId) ?? 0) + w.amount)
  }

  const items: TimelineItem[] = []
  let balance = month.openingBalance
  const retained = month.reserveRetained
  // Salary-day item: what went to the reserve and/or what stayed in the account
  let sweepDate = month.reserveDeposit?.date ?? retained?.date ?? null
  const sweep = (date: string) => {
    sweepDate = null
    const amount = month.reserveDeposit?.amount ?? 0
    balance -= amount
    items.push({
      kind: 'deposit',
      date,
      amount,
      retained: retained?.amount ?? 0,
      shortfallDate: retained?.shortfallDate ?? null,
      balance,
    })
  }

  for (const event of events) {
    if (sweepDate && event.date >= sweepDate) sweep(sweepDate)
    const before = balance
    balance += event.sign * event.amount
    if (event.sign > 0) {
      items.push({ ...event, kind: 'cash', balance, fromReserve: 0, uncovered: 0 })
      continue
    }
    const fromReserve = withdrawals.get(event.id) ?? 0
    balance += fromReserve
    // Only the new hole counts: a shortfall carried from before was already reported
    const uncovered = Math.max(0, Math.min(0, before) - Math.min(0, balance))
    items.push({ ...event, kind: 'cash', balance, fromReserve, uncovered })
  }
  if (sweepDate) sweep(sweepDate)
  if (month.reserveYield > 0) {
    items.push({
      kind: 'yield',
      date: lastDayIso(month.year, month.month),
      amount: month.reserveYield,
    })
  }
  return items
}

/** Only the receipts and bills of a timeline (the deposit and yield left out). */
export function cashEvents(items: TimelineItem[]): TimelineEvent[] {
  return items.filter((item): item is TimelineEvent => item.kind === 'cash')
}

export type ProjectionSummary = {
  netSalary: number
  extrasTotal: number
  /** Total taken from the emergency reserve in the period */
  reserveUsedTotal: number
  /** Months with at least one withdrawal from the reserve */
  reserveMonths: number
  /** Reserve left at the end of the period; null = not tracked */
  reserveFinal: number | null
  /** Day the reserve ran out (or the first uncovered bill when it started empty) */
  reserveDepletedOn: string | null
  /**
   * New shortfall the reserve could not cover, summed over the period. Money paid back in
   * between does not subtract, so it can exceed the worst balance (100 short, 50 paid, 30 short = 130).
   */
  uncoveredTotal: number
  finalBalance: number
  /** Total sent to the reserve on salary days in the period */
  depositTotal: number
  /** Months with a deposit to the reserve */
  depositMonths: number
  /** Total yield credited to the reserve in the period */
  yieldTotal: number
}

/** Header numbers for the selected scenario. */
export function summarizeScenario(months: ScenarioMonth[], netSalary: number): ProjectionSummary {
  const uncoveredEvents = months.flatMap(m => cashEvents(timeline(m)).filter(e => e.uncovered > 0))
  const tracked = months.length > 0 && months[0].reserveOpening !== null
  // A reserve informed as 0 never "runs out" in a withdrawal: the first uncovered bill marks it
  const depletedOn =
    months.find(m => m.reserveDepletedOn)?.reserveDepletedOn ??
    (tracked ? (uncoveredEvents[0]?.date ?? null) : null)

  return {
    netSalary,
    extrasTotal: months.reduce((total, m) => total + m.extrasTotal, 0),
    reserveUsedTotal: months.reduce((total, m) => total + m.reserveUsed, 0),
    reserveMonths: months.filter(m => m.reserveUsed > 0).length,
    reserveFinal: months.at(-1)?.reserveClosing ?? null,
    reserveDepletedOn: depletedOn,
    uncoveredTotal: uncoveredEvents.reduce((total, e) => total + e.uncovered, 0),
    finalBalance: months.at(-1)?.closingBalance ?? 0,
    depositTotal: months.reduce((total, m) => total + (m.reserveDeposit?.amount ?? 0), 0),
    depositMonths: months.filter(m => m.reserveDeposit !== null).length,
    yieldTotal: months.reduce((total, m) => total + m.reserveYield, 0),
  }
}
