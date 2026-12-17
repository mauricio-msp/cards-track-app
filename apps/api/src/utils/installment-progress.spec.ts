import { describe, expect, it } from 'vitest'

import { computeElapsedInstallments, computeRemainingInstallments } from './installment-progress'

describe('computeRemainingInstallments', () => {
  it('regression BUG-04: deducts installments anticipated into the viewed invoice', () => {
    // 10x loan, Jan view: natural #1 + #8..#10 anticipated into Jan (tail) → 6 left (#2..#7).
    expect(
      computeRemainingInstallments({
        installmentsCount: 10,
        minNonAnticipated: 1,
        minAll: 1,
        anticipatedEarlierCount: 0,
        anticipatedInViewedCount: 3,
      }),
    ).toBe(6)
  })

  it('full anticipation into the viewed invoice → 0 remaining', () => {
    expect(
      computeRemainingInstallments({
        installmentsCount: 10,
        minNonAnticipated: 1,
        minAll: 1,
        anticipatedEarlierCount: 0,
        anticipatedInViewedCount: 9,
      }),
    ).toBe(0)
  })

  it('no anticipation keeps the natural count', () => {
    expect(
      computeRemainingInstallments({
        installmentsCount: 10,
        minNonAnticipated: 2,
        minAll: 2,
        anticipatedEarlierCount: 0,
        anticipatedInViewedCount: 0,
      }),
    ).toBe(8)
  })

  it('anticipated into an earlier month still counts (via elapsed)', () => {
    // July view: natural #2, #10 anticipated into June → elapsed 3 → 7 left.
    expect(
      computeRemainingInstallments({
        installmentsCount: 10,
        minNonAnticipated: 2,
        minAll: 2,
        anticipatedEarlierCount: 1,
        anticipatedInViewedCount: 0,
      }),
    ).toBe(7)
  })

  it('invoice with only anticipated rows does not deduct them twice', () => {
    expect(
      computeRemainingInstallments({
        installmentsCount: 10,
        minNonAnticipated: null,
        minAll: 4,
        anticipatedEarlierCount: 0,
        anticipatedInViewedCount: 3,
      }),
    ).toBe(6)
  })
})

describe('computeElapsedInstallments', () => {
  it('normal purchase: elapsed is the natural installment number in the viewed invoice', () => {
    // July view of a 10x purchase, only installment #2 present, nothing anticipated.
    expect(
      computeElapsedInstallments({
        minNonAnticipated: 2,
        minAll: 2,
        anticipatedEarlierCount: 0,
      }),
    ).toBe(2)
  })

  it('tail-anticipated installment billed in an earlier month bumps the count', () => {
    // July view: natural #2 present; installment #10 was anticipated into June (earlier).
    // Nubank shows "3 de 10" -> elapsed must be 3.
    expect(
      computeElapsedInstallments({
        minNonAnticipated: 2,
        minAll: 2,
        anticipatedEarlierCount: 1,
      }),
    ).toBe(3)
  })

  it('multiple installments anticipated earlier stack', () => {
    expect(
      computeElapsedInstallments({
        minNonAnticipated: 3,
        minAll: 3,
        anticipatedEarlierCount: 2,
      }),
    ).toBe(5)
  })

  it('falls back to minAll when the invoice only holds anticipated rows', () => {
    expect(
      computeElapsedInstallments({
        minNonAnticipated: null,
        minAll: 4,
        anticipatedEarlierCount: 0,
      }),
    ).toBe(4)
  })
})
