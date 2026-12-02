/**
 * Card limit in use after partial invoice payments (RF-11). A payment may also cover
 * loans, which don't use limit, so the result is floored at zero.
 */
export function netLimitUsed(used: number, paidInAdvance: number): number {
  return Math.max(0, used - paidInAdvance)
}
