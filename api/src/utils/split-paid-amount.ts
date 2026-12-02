export type InstallmentRef = { id: string; number: number }

/**
 * Splits a paid amount (cents) across the anticipated installments so the
 * new amounts sum exactly to `paid`: each gets floor(paid / n) and the
 * leftover cents go to the installment with the highest `number`.
 * Output keeps the input order.
 */
export function splitPaidAmount(
  paid: number,
  rows: InstallmentRef[],
): { id: string; amount: number }[] {
  if (rows.length === 0) return []

  const base = Math.floor(paid / rows.length)
  const remainder = paid - base * rows.length
  const last = rows.reduce((max, row) => (row.number > max.number ? row : max))

  return rows.map(row => ({
    id: row.id,
    amount: row.id === last.id ? base + remainder : base,
  }))
}
