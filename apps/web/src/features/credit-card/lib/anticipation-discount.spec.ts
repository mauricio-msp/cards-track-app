import { describe, expect, it } from 'vitest'

import { computeAnticipationDiscount } from './anticipation-discount'

// 3 × R$ 572,43
const FULL = 171729

describe('computeAnticipationDiscount', () => {
  it('empty input → anticipate at full value, no discount', () => {
    expect(computeAnticipationDiscount(FULL, '', 3)).toEqual({ discount: 0 })
    expect(computeAnticipationDiscount(FULL, '   ', 3)).toEqual({ discount: 0 })
  })

  it('valid paid amount → discount = full - paid', () => {
    expect(computeAnticipationDiscount(FULL, '1.600,00', 3)).toEqual({
      paidAmount: 160000,
      discount: 11729,
    })
  })

  it('paid equal to full → zero discount, no error', () => {
    const result = computeAnticipationDiscount(FULL, '1.717,29', 3)
    expect(result.error).toBeUndefined()
    expect(result.discount).toBe(0)
  })

  it('paid above full → error', () => {
    const result = computeAnticipationDiscount(FULL, '1.717,30', 3)
    expect(result.error).toMatch(/não pode ser maior/)
  })

  it('zero → error', () => {
    expect(computeAnticipationDiscount(FULL, '0,00', 3).error).toMatch(/maior que zero/)
  })

  it('less than 1 cent per installment → error', () => {
    expect(computeAnticipationDiscount(FULL, '0,02', 3).error).toMatch(/baixo demais/)
  })
})
