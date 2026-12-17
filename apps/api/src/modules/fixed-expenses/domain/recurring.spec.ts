import { describe, expect, it } from 'vitest'

import { countDueUntil, extendRecurring, propagateRecurring } from './schedule'

describe('countDueUntil', () => {
  it('counts monthly due dates on or before the limit', () => {
    expect(countDueUntil('2026-12-10', 10, '2026-12-09')).toBe(0)
    expect(countDueUntil('2026-12-10', 10, '2026-12-10')).toBe(1)
    expect(countDueUntil('2026-12-10', 10, '2027-12-31')).toBe(13)
    expect(countDueUntil('2026-12-10', 10, '2027-12-09')).toBe(12)
  })

  it('respects month-end clamping (day 31)', () => {
    expect(countDueUntil('2027-01-31', 31, '2027-02-28')).toBe(2)
  })
})

describe('extendRecurring', () => {
  it('generates the missing months repeating the latest amount, not estimated', () => {
    const next = extendRecurring({
      firstDueDate: '2026-12-10',
      dueDay: 10,
      existing: [
        { number: 1, amount: 9990, isEstimated: false },
        { number: 2, amount: 11990, isEstimated: false },
      ],
      untilDate: '2027-03-31',
    })
    expect(next).toEqual([
      { number: 3, dueDate: '2027-02-10', amount: 11990, isEstimated: false },
      { number: 4, dueDate: '2027-03-10', amount: 11990, isEstimated: false },
    ])
  })

  it('does nothing when the horizon is already covered', () => {
    expect(
      extendRecurring({
        firstDueDate: '2026-12-10',
        dueDay: 10,
        existing: [{ number: 1, amount: 9990, isEstimated: false }],
        untilDate: '2026-12-31',
      }),
    ).toEqual([])
  })
})

describe('propagateRecurring', () => {
  it('applies a price change to every later unpaid month', () => {
    const paid = new Date()
    expect(
      propagateRecurring(
        [
          { number: 1, paidAt: paid },
          { number: 2, paidAt: null },
          { number: 3, paidAt: paid },
          { number: 4, paidAt: null },
        ],
        1,
        12990,
      ),
    ).toEqual({ numbers: [2, 4], amount: 12990, onlyEstimated: false })
  })
})
