import type { PurchaseKind } from '@/db/schema'
import { addMonths } from '@/utils/invoice-dates'

/** Half-open date window `[from, to)` in `YYYY-MM-DD`. */
export type DateWindow = { from: string; to: string }

/**
 * Purchases affected by a manual closing: regular purchases (subscriptions included)
 * dated from the manual closing day up to — not including — the natural closing day.
 * Loans are billed by their charge date, never by the card closing.
 */
export function selectPurchasesToMove<T extends { purchaseDate: string; kind: PurchaseKind }>(
  purchases: T[],
  window: DateWindow,
): T[] {
  return purchases.filter(
    p => p.kind === 'purchase' && p.purchaseDate >= window.from && p.purchaseDate < window.to,
  )
}

export type InstallmentShift = { month: number; year: number; installmentIds: string[] }

/**
 * Target invoice for each installment moved `delta` months, grouped by target.
 * Anticipated installments stay in the invoice they were anticipated into.
 */
export function planInstallmentShifts(
  rows: { id: string; month: number; year: number; anticipatedAt: Date | null }[],
  delta: number,
): InstallmentShift[] {
  const byTarget = new Map<string, InstallmentShift>()

  for (const row of rows) {
    if (row.anticipatedAt) continue
    const target = addMonths({ month: row.month, year: row.year }, delta)
    const key = `${target.year}-${target.month}`
    const shift = byTarget.get(key) ?? { ...target, installmentIds: [] }
    shift.installmentIds.push(row.id)
    byTarget.set(key, shift)
  }

  return [...byTarget.values()].sort((a, b) => a.year * 12 + a.month - (b.year * 12 + b.month))
}
