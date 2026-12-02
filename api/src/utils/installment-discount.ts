/** Discount granted on an installment anticipated for less than its full value (cents). */
export function installmentDiscount(amount: number, originalAmount: number | null): number {
  if (originalAmount == null) return 0
  return Math.max(originalAmount - amount, 0)
}
