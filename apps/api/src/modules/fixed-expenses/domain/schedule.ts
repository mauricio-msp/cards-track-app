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

export function summarize(installments: ScheduleInstallment[]): ScheduleSummary {
  const sorted = installments.slice().sort((a, b) => a.number - b.number)
  const paid = sorted.filter(i => i.paidAt)
  const pending = sorted.filter(i => !i.paidAt)
  const next = pending[0]

  return {
    totalCount: sorted.length,
    paidCount: paid.length,
    paidAmount: paid.reduce((sum, i) => sum + i.amount, 0),
    remainingAmount: pending.reduce((sum, i) => sum + i.amount, 0),
    hasEstimatedRemaining: pending.some(i => i.isEstimated),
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
 * Next installments of a recurring expense up to `untilDate`, repeating the latest amount as a
 * known (non-estimated) value — recurring bills keep their price until the user changes it.
 */
export function extendRecurring(params: {
  firstDueDate: string
  dueDay: number
  existing: Pick<ScheduleEntry, 'number' | 'amount'>[]
  untilDate: string
}): ScheduleEntry[] {
  const target = countDueUntil(params.firstDueDate, params.dueDay, params.untilDate)
  const latest = params.existing.reduce<Pick<ScheduleEntry, 'number' | 'amount'> | null>(
    (max, i) => (!max || i.number > max.number ? i : max),
    null,
  )
  const have = latest?.number ?? 0
  if (!latest || target <= have) return []

  return buildSchedule({
    firstDueDate: params.firstDueDate,
    dueDay: params.dueDay,
    installmentsCount: target,
    amount: latest.amount,
  })
    .slice(have)
    .map(entry => ({ ...entry, isEstimated: false }))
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
