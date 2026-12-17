import { describe, expect, it } from 'vitest'

import { installmentDiscount } from './installment-discount'

describe('installmentDiscount', () => {
  it('is zero when the installment was never discounted', () => {
    expect(installmentDiscount(57243, null)).toBe(0)
  })

  it('is the difference between the full and the charged value', () => {
    expect(installmentDiscount(53333, 57243)).toBe(3910)
  })

  it('sums to the anticipation discount across the split', () => {
    const rows = [
      { amount: 53333, originalAmount: 57243 },
      { amount: 53333, originalAmount: 57243 },
      { amount: 53334, originalAmount: 57243 },
    ]
    const total = rows.reduce((sum, r) => sum + installmentDiscount(r.amount, r.originalAmount), 0)
    expect(total).toBe(11729)
  })

  it('never goes negative', () => {
    expect(installmentDiscount(60000, 57243)).toBe(0)
  })
})
