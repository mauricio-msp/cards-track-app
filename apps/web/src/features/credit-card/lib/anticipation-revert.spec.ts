import { describe, expect, it } from 'vitest'

import { getRevertSummary } from './anticipation-revert'

describe('getRevertSummary', () => {
  it('multiplies the per-installment amount by the anticipated count', () => {
    expect(
      getRevertSummary({
        anticipatedInstallmentsCount: 3,
        members: [{ perInstallmentAmount: 10000 }],
      }),
    ).toEqual({ count: 3, amount: 300 })
  })

  it('sums every member share', () => {
    expect(
      getRevertSummary({
        anticipatedInstallmentsCount: 2,
        members: [{ perInstallmentAmount: 5000 }, { perInstallmentAmount: 2550 }],
      }),
    ).toEqual({ count: 2, amount: 151 })
  })

  it('treats a missing count as zero', () => {
    expect(
      getRevertSummary({
        anticipatedInstallmentsCount: null,
        members: [{ perInstallmentAmount: 10000 }],
      }),
    ).toEqual({ count: 0, amount: 0 })
  })
})
