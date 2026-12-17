/** Date (YYYY-MM-DD) of the last installment, mirroring the api schedule rule (day clamps to month end). */
export function lastInstallmentDate(
  firstDueDate: Date,
  dueDay: number,
  installmentsCount: number,
): Date {
  const monthIndex = firstDueDate.getMonth() + installmentsCount - 1
  const year = firstDueDate.getFullYear() + Math.floor(monthIndex / 12)
  const month = monthIndex % 12
  const lastDay = new Date(year, month + 1, 0).getDate()
  return new Date(year, month, Math.min(dueDay, lastDay))
}

/** Local calendar date as YYYY-MM-DD (avoids the UTC shift of toISOString). */
export function toIsoDate(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** Parses an api date (YYYY-MM-DD) as a local Date (no UTC shift); undefined when empty. */
export function fromIsoDate(isoDate: string): Date | undefined {
  if (!isoDate) return undefined
  const [year, month, day] = isoDate.split('-').map(Number)
  return new Date(year, month - 1, day)
}

/** Formats an api date (YYYY-MM-DD) as dd/mm/yyyy without timezone shifts. */
export function formatIsoDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-')
  return `${day}/${month}/${year}`
}

/** True when the due date is before today's local date. */
export function isOverdue(isoDate: string, today: Date = new Date()): boolean {
  return isoDate < toIsoDate(today)
}

/** Same bound the api enforces for a single fixed expense. */
export const MAX_INSTALLMENTS = 480

/** True when the due date is today or earlier - same rule as the api "pay overdue" batch. */
export function isDueByToday(isoDate: string, today: Date = new Date()): boolean {
  return isoDate <= toIsoDate(today)
}

function dueDateIn(year: number, month: number, dueDay: number): Date {
  const normalized = new Date(year, month, 1)
  const y = normalized.getFullYear()
  const m = normalized.getMonth()
  const lastDay = new Date(y, m + 1, 0).getDate()
  return new Date(y, m, Math.min(dueDay, lastDay))
}

const dateOnly = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate())

/** First due date on or after today (this month's if not passed yet, otherwise next month's). */
export function nextDueOnOrAfter(today: Date, dueDay: number): Date {
  const thisMonth = dueDateIn(today.getFullYear(), today.getMonth(), dueDay)
  return thisMonth >= dateOnly(today)
    ? thisMonth
    : dueDateIn(today.getFullYear(), today.getMonth() + 1, dueDay)
}

/** Most recent due date on or before today. */
export function lastDueOnOrBefore(today: Date, dueDay: number): Date {
  const thisMonth = dueDateIn(today.getFullYear(), today.getMonth(), dueDay)
  return thisMonth <= dateOnly(today)
    ? thisMonth
    : dueDateIn(today.getFullYear(), today.getMonth() - 1, dueDay)
}

/**
 * First installment date from how many are already paid, assuming payments are up to date:
 * the last paid one is the most recent due date until today. With none paid, the first one is
 * the next due date.
 */
export function firstDueFromPaid(today: Date, dueDay: number, paidCount: number): Date {
  if (paidCount <= 0) return nextDueOnOrAfter(today, dueDay)
  const lastPaid = lastDueOnOrBefore(today, dueDay)
  return dueDateIn(lastPaid.getFullYear(), lastPaid.getMonth() - (paidCount - 1), dueDay)
}

/** Cents as the masked BRL input text (e.g. 27333 → "273,33"). */
export function centsToInput(cents: number): string {
  return (cents / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 })
}

/**
 * Months a fixed ↔ variable switch re-values (same rule as the api): to variable, unpaid months
 * after the current one; to fixed, unpaid months still estimated.
 */
export function countKindSwitchAffected(
  installments: { dueDate: string; isEstimated: boolean; paidAt: string | null }[],
  toVariable: boolean,
  today: Date = new Date(),
): number {
  const monthEnd = toIsoDate(new Date(today.getFullYear(), today.getMonth() + 1, 0))
  return installments.filter(i =>
    toVariable ? !i.paidAt && i.dueDate > monthEnd : !i.paidAt && i.isEstimated,
  ).length
}
