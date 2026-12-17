import type { CashEvent, ProjectionMonth } from '@/features/projection/api/schemas'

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
  closingBalance: number
  lowestBalance: number
  lowestBalanceDate: string | null
  hasEstimated: boolean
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
  }
}

/** Receipts and bills in date order with the balance after each one (detail timeline). */
export function timeline(month: ScenarioMonth): (CashEvent & { sign: 1 | -1; balance: number })[] {
  const events = [
    ...month.receipts.map(event => ({ ...event, sign: 1 as const })),
    ...month.bills.map(event => ({ ...event, sign: -1 as const })),
  ].sort((a, b) => (a.date === b.date ? b.sign - a.sign : a.date < b.date ? -1 : 1))

  let balance = month.openingBalance
  return events.map(event => {
    balance += event.sign * event.amount
    return { ...event, balance }
  })
}

export type ProjectionSummary = {
  netSalary: number
  extrasTotal: number
  /** Month whose balance dips the most below zero (before the next money arrives) */
  shortfallMonth: ScenarioMonth | null
  shortfallMonths: number
  finalBalance: number
}

/** Header numbers for the selected scenario. */
export function summarizeScenario(months: ScenarioMonth[], netSalary: number): ProjectionSummary {
  const short = months.filter(m => m.lowestBalance < 0)
  return {
    netSalary,
    extrasTotal: months.reduce((total, m) => total + m.extrasTotal, 0),
    shortfallMonth: short.reduce<ScenarioMonth | null>(
      (worst, m) => (!worst || m.lowestBalance < worst.lowestBalance ? m : worst),
      null,
    ),
    shortfallMonths: short.length,
    finalBalance: months.at(-1)?.closingBalance ?? 0,
  }
}
