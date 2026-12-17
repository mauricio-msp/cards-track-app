export type ScheduleEntry = {
  number: number
  dueDate: string // YYYY-MM-DD
  amount: number // cents
  isEstimated: boolean
}

export type ScheduleInstallment = ScheduleEntry & { paidAt: Date | null }

export type ScheduleSummary = {
  totalCount: number
  paidCount: number
  paidAmount: number
  remainingAmount: number
  hasEstimatedRemaining: boolean
  nextInstallment: ScheduleEntry | null
}

function toIsoDate(year: number, month: number, day: number): string {
  return new Date(Date.UTC(year, month, day)).toISOString().slice(0, 10)
}

function lastDayOfMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
}

/** One installment per month from the first due date's month; missing days clamp to month end. */
export function buildSchedule(params: {
  firstDueDate: string
  dueDay: number
  installmentsCount: number
  amount: number
}): ScheduleEntry[] {
  const [year, month] = params.firstDueDate.split('-').map(Number)

  return Array.from({ length: params.installmentsCount }, (_, i) => {
    const monthIndex = month - 1 + i
    const y = year + Math.floor(monthIndex / 12)
    const m = monthIndex % 12
    const day = Math.min(params.dueDay, lastDayOfMonth(y, m))

    return {
      number: i + 1,
      dueDate: toIsoDate(y, m, day),
      amount: params.amount,
      isEstimated: i > 0,
    }
  })
}

/** New amount for later installments; recurring price changes also overwrite non-estimated ones. */
export type EstimatePropagation = { numbers: number[]; amount: number; onlyEstimated?: boolean }

/**
 * Unpaid estimated installments after the confirmed one take its amount as projection, up to the
 * next confirmed installment — beyond it, that later real value is the "last known" one. Paid
 * installments are history and never re-estimated.
 */
export function propagateEstimate(
  installments: Pick<ScheduleInstallment, 'number' | 'isEstimated' | 'paidAt'>[],
  confirmedNumber: number,
  amount: number,
): EstimatePropagation | null {
  const later = installments
    .filter(i => i.number > confirmedNumber)
    .sort((a, b) => a.number - b.number)
  const nextConfirmed = later.findIndex(i => !i.isEstimated)
  const range = nextConfirmed === -1 ? later : later.slice(0, nextConfirmed)
  const numbers = range.filter(i => !i.paidAt).map(i => i.number)

  return numbers.length > 0 ? { numbers, amount } : null
}

/** Recurring bills have no end: their "remaining" is the next 12 unpaid bills, not the generated horizon. */
export const RECURRING_SUMMARY_BILLS = 12

export function summarize(
  installments: ScheduleInstallment[],
  options: { pendingLimit?: number } = {},
): ScheduleSummary {
  const sorted = installments.slice().sort((a, b) => a.number - b.number)
  const paid = sorted.filter(i => i.paidAt)
  const pending = sorted.filter(i => !i.paidAt)
  const next = pending[0]
  const remaining =
    options.pendingLimit === undefined ? pending : pending.slice(0, options.pendingLimit)

  return {
    totalCount: sorted.length,
    paidCount: paid.length,
    paidAmount: paid.reduce((sum, i) => sum + i.amount, 0),
    remainingAmount: remaining.reduce((sum, i) => sum + i.amount, 0),
    hasEstimatedRemaining: remaining.some(i => i.isEstimated),
    nextInstallment: next
      ? {
          number: next.number,
          dueDate: next.dueDate,
          amount: next.amount,
          isEstimated: next.isEstimated,
        }
      : null,
  }
}

/** Number of monthly due dates (from the first one) that fall on or before `untilDate`. */
export function countDueUntil(firstDueDate: string, dueDay: number, untilDate: string): number {
  const [fy, fm] = firstDueDate.split('-').map(Number)
  const [uy, um] = untilDate.split('-').map(Number)
  const months = (uy - fy) * 12 + (um - fm) + 1
  if (months <= 0) return 0
  const last = buildSchedule({ firstDueDate, dueDay, installmentsCount: months, amount: 0 }).at(-1)
  return last && last.dueDate > untilDate ? months - 1 : months
}

/**
 * Next installments of a recurring expense up to `untilDate`. Fixed amount: repeats the latest
 * amount as a known (non-estimated) value — the price holds until the user changes it. Variable
 * amount: new months are estimated by the average of the latest confirmed ones.
 */
export function extendRecurring(params: {
  firstDueDate: string
  dueDay: number
  existing: Pick<ScheduleEntry, 'number' | 'amount' | 'isEstimated'>[]
  untilDate: string
  variableAmount?: boolean
}): ScheduleEntry[] {
  const target = countDueUntil(params.firstDueDate, params.dueDay, params.untilDate)
  const latest = params.existing.reduce<Pick<ScheduleEntry, 'number' | 'amount'> | null>(
    (max, i) => (!max || i.number > max.number ? i : max),
    null,
  )
  const have = latest?.number ?? 0
  if (!latest || target <= have) return []

  const amount = params.variableAmount
    ? estimateFromConfirmed(params.existing, have + 1, latest.amount)
    : latest.amount

  return buildSchedule({
    firstDueDate: params.firstDueDate,
    dueDay: params.dueDay,
    installmentsCount: target,
    amount,
  })
    .slice(have)
    .map(entry => ({ ...entry, isEstimated: params.variableAmount === true }))
}

/** How many confirmed months feed the estimate of a variable-amount expense. */
export const ESTIMATE_WINDOW = 3

/** One installment's new amount (and optionally its estimated flag) applied in a batch. */
export type InstallmentAmountUpdate = { number: number; amount: number; isEstimated?: boolean }

type EstimableInstallment = Pick<ScheduleInstallment, 'number' | 'amount' | 'isEstimated'>

/**
 * Estimate for a month of a variable-amount expense: rounded average (cents) of the latest
 * confirmed months before it, up to ESTIMATE_WINDOW. With none confirmed, the fallback stays.
 */
export function estimateFromConfirmed(
  installments: EstimableInstallment[],
  beforeNumber: number,
  fallback: number,
): number {
  const confirmed = installments
    .filter(i => !i.isEstimated && i.number < beforeNumber)
    .sort((a, b) => b.number - a.number)
    .slice(0, ESTIMATE_WINDOW)
  if (confirmed.length === 0) return fallback

  return Math.round(confirmed.reduce((sum, i) => sum + i.amount, 0) / confirmed.length)
}

/**
 * Recomputes every unpaid estimated month of a variable-amount expense from the confirmed ones
 * before it. Confirmed months never change; paid months are history and are left as they are.
 * Returns only the months whose amount actually changes.
 */
export function reestimateVariable(
  installments: (EstimableInstallment & Pick<ScheduleInstallment, 'paidAt'>)[],
): InstallmentAmountUpdate[] {
  return installments
    .filter(i => i.isEstimated && !i.paidAt)
    .sort((a, b) => a.number - b.number)
    .flatMap(i => {
      const amount = estimateFromConfirmed(installments, i.number, i.amount)
      return amount === i.amount ? [] : [{ number: i.number, amount }]
    })
}

type SwitchableInstallment = EstimableInstallment & Pick<ScheduleInstallment, 'paidAt' | 'dueDate'>

function lastDayOfMonthIso(isoDate: string): string {
  const [year, month] = isoDate.split('-').map(Number)
  return toIsoDate(year, month - 1, lastDayOfMonth(year, month - 1))
}

/**
 * Fixed → variable: unpaid months after the current one become estimated by the average of the
 * confirmed months before each. Paid months and the current month keep their known value.
 */
export function switchToVariable(
  installments: SwitchableInstallment[],
  today: string,
): InstallmentAmountUpdate[] {
  const monthEnd = lastDayOfMonthIso(today)
  const affected = new Set(
    installments.filter(i => !i.paidAt && i.dueDate > monthEnd).map(i => i.number),
  )
  const next = installments.map(i => (affected.has(i.number) ? { ...i, isEstimated: true } : i))

  return next
    .filter(i => affected.has(i.number))
    .sort((a, b) => a.number - b.number)
    .map(i => ({
      number: i.number,
      amount: estimateFromConfirmed(next, i.number, i.amount),
      isEstimated: true,
    }))
}

/**
 * Variable → fixed: unpaid estimated months take the latest confirmed amount before them (or keep
 * their own when none) as a known value. Confirmed and paid months are left as they are.
 */
export function switchToFixed(installments: SwitchableInstallment[]): InstallmentAmountUpdate[] {
  const confirmed = installments.filter(i => !i.isEstimated).sort((a, b) => b.number - a.number)

  return installments
    .filter(i => i.isEstimated && !i.paidAt)
    .sort((a, b) => a.number - b.number)
    .map(i => ({
      number: i.number,
      amount: confirmed.find(c => c.number < i.number)?.amount ?? i.amount,
      isEstimated: false,
    }))
}

export type PendingEstimate = {
  fixedExpenseId: string
  name: string
  number: number
  dueDate: string
  amount: number
  isOverdue: boolean
}

function addDaysIso(isoDate: string, days: number): string {
  const [year, month, day] = isoDate.split('-').map(Number)
  return toIsoDate(year, month - 1, day + days)
}

/**
 * Unpaid months of variable-amount expenses still estimated that are due within `days` from
 * `today` or already overdue — the bills whose real amount the user should inform.
 */
export function pendingEstimates(
  expenses: {
    id: string
    name: string
    variableAmount: boolean
    installments: Pick<
      ScheduleInstallment,
      'number' | 'dueDate' | 'amount' | 'isEstimated' | 'paidAt'
    >[]
  }[],
  today: string,
  days = 7,
): PendingEstimate[] {
  const limit = addDaysIso(today, days)

  return expenses
    .filter(expense => expense.variableAmount)
    .flatMap(expense =>
      expense.installments
        .filter(i => i.isEstimated && !i.paidAt && i.dueDate <= limit)
        .map(i => ({
          fixedExpenseId: expense.id,
          name: expense.name,
          number: i.number,
          dueDate: i.dueDate,
          amount: i.amount,
          isOverdue: i.dueDate < today,
        })),
    )
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.name.localeCompare(b.name))
}

/** Recurring price change: the new amount applies to every later unpaid installment. */
export function propagateRecurring(
  installments: Pick<ScheduleInstallment, 'number' | 'paidAt'>[],
  changedNumber: number,
  amount: number,
): EstimatePropagation | null {
  const numbers = installments
    .filter(i => i.number > changedNumber && !i.paidAt)
    .map(i => i.number)
    .sort((a, b) => a - b)
  return numbers.length > 0 ? { numbers, amount, onlyEstimated: false } : null
}
