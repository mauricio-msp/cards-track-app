import { describe, expect, it } from 'vitest'

import {
  estimateFromConfirmed,
  extendRecurring,
  pendingEstimates,
  reestimateVariable,
  switchToFixed,
  switchToVariable,
} from './schedule'

const paid = new Date('2026-11-10T12:00:00Z')

function month(
  number: number,
  amount: number,
  opts: { isEstimated?: boolean; paidAt?: Date | null; dueDate?: string } = {},
) {
  const monthIndex = 8 + number // number 1 → 2026-10
  const year = 2026 + Math.floor(monthIndex / 12)
  const m = (monthIndex % 12) + 1
  return {
    number,
    amount,
    isEstimated: opts.isEstimated ?? true,
    paidAt: opts.paidAt ?? null,
    dueDate: opts.dueDate ?? `${year}-${String(m).padStart(2, '0')}-10`,
  }
}

describe('estimateFromConfirmed', () => {
  it('keeps the fallback when nothing is confirmed', () => {
    expect(estimateFromConfirmed([month(1, 25000), month(2, 25000)], 3, 25000)).toBe(25000)
  })

  it('averages the confirmed months that exist when fewer than three', () => {
    const list = [month(1, 23000, { isEstimated: false }), month(2, 25000)]
    expect(estimateFromConfirmed(list, 3, 25000)).toBe(23000)
    const two = [month(1, 23000, { isEstimated: false }), month(2, 28000, { isEstimated: false })]
    expect(estimateFromConfirmed(two, 3, 25000)).toBe(25500)
  })

  it('uses only the latest three confirmed months before the target, rounding cents', () => {
    const list = [
      month(1, 99999, { isEstimated: false }),
      month(2, 23000, { isEstimated: false }),
      month(3, 28000, { isEstimated: false }),
      month(4, 31000, { isEstimated: false }),
      month(5, 1, { isEstimated: false }), // after the target: ignored
    ]
    expect(estimateFromConfirmed(list, 5, 25000)).toBe(27333)
  })
})

describe('reestimateVariable', () => {
  it('recomputes unpaid estimated months and skips confirmed and paid ones', () => {
    const list = [
      month(1, 23000, { isEstimated: false }),
      month(2, 28000, { isEstimated: false }),
      month(3, 25000, { paidAt: paid }), // paid while estimated: history
      month(4, 25000),
      month(5, 25000),
    ]
    expect(reestimateVariable(list)).toEqual([
      { number: 4, amount: 25500 },
      { number: 5, amount: 25500 },
    ])
  })

  it('handles a month confirmed out of order: each estimate uses the months before it', () => {
    const list = [
      month(1, 20000, { isEstimated: false }),
      month(2, 20000), // still estimated
      month(3, 30000, { isEstimated: false }), // confirmed ahead of month 2
      month(4, 20000),
    ]
    expect(reestimateVariable(list)).toEqual([{ number: 4, amount: 25000 }])
  })

  it('returns nothing when every estimate is already up to date', () => {
    const list = [month(1, 20000, { isEstimated: false }), month(2, 20000)]
    expect(reestimateVariable(list)).toEqual([])
  })
})

describe('extendRecurring with variable amount', () => {
  it('generates new months estimated by the average of the latest confirmed', () => {
    const next = extendRecurring({
      firstDueDate: '2026-10-10',
      dueDay: 10,
      existing: [
        { number: 1, amount: 23000, isEstimated: false },
        { number: 2, amount: 28000, isEstimated: false },
        { number: 3, amount: 31000, isEstimated: false },
        { number: 4, amount: 25000, isEstimated: true },
      ],
      untilDate: '2027-02-28',
      variableAmount: true,
    })
    expect(next).toEqual([{ number: 5, dueDate: '2027-02-10', amount: 27333, isEstimated: true }])
  })

  it('falls back to the latest amount when no month is confirmed yet', () => {
    const next = extendRecurring({
      firstDueDate: '2026-10-10',
      dueDay: 10,
      existing: [{ number: 1, amount: 25000, isEstimated: true }],
      untilDate: '2026-11-30',
      variableAmount: true,
    })
    expect(next).toEqual([{ number: 2, dueDate: '2026-11-10', amount: 25000, isEstimated: true }])
  })

  it('keeps the fixed behavior when the amount is not variable', () => {
    const next = extendRecurring({
      firstDueDate: '2026-10-10',
      dueDay: 10,
      existing: [{ number: 1, amount: 9990, isEstimated: false }],
      untilDate: '2026-11-30',
    })
    expect(next).toEqual([{ number: 2, dueDate: '2026-11-10', amount: 9990, isEstimated: false }])
  })
})

describe('switchToVariable', () => {
  it('estimates unpaid months after the current one and keeps the current and paid ones', () => {
    const list = [
      month(1, 23000, { isEstimated: false, paidAt: paid }),
      month(2, 28000, { isEstimated: false }), // current month (nov), unpaid
      month(3, 28000, { isEstimated: false }),
      month(4, 28000, { isEstimated: false }),
    ]
    expect(switchToVariable(list, '2026-11-05')).toEqual([
      { number: 3, amount: 25500, isEstimated: true },
      { number: 4, amount: 25500, isEstimated: true },
    ])
  })

  it('keeps a future month that was already paid', () => {
    const list = [
      month(1, 23000, { isEstimated: false }),
      month(2, 28000, { isEstimated: false }),
      month(3, 28000, { isEstimated: false, paidAt: paid }), // paid ahead of time
      month(4, 28000, { isEstimated: false }),
    ]
    expect(switchToVariable(list, '2026-11-05')).toEqual([
      { number: 4, amount: 26333, isEstimated: true },
    ])
  })
})

describe('switchToFixed', () => {
  it('turns unpaid estimates into the latest confirmed amount before them', () => {
    const list = [
      month(1, 23000, { isEstimated: false }),
      month(2, 25500),
      month(3, 31000, { isEstimated: false }),
      month(4, 27000),
      month(5, 27000, { paidAt: paid }),
    ]
    expect(switchToFixed(list)).toEqual([
      { number: 2, amount: 23000, isEstimated: false },
      { number: 4, amount: 31000, isEstimated: false },
    ])
  })

  it('keeps the own amount when no month is confirmed', () => {
    expect(switchToFixed([month(1, 25000)])).toEqual([
      { number: 1, amount: 25000, isEstimated: false },
    ])
  })
})

describe('pendingEstimates', () => {
  const energy = {
    id: 'e1',
    name: 'Energia',
    variableAmount: true,
    installments: [
      month(1, 23000, { isEstimated: false }), // 2026-10-10 confirmed
      month(2, 25000), // 2026-11-10 overdue, unpaid
      month(3, 25000), // 2026-12-10 within 7 days
      month(4, 25000), // 2027-01-10 too far
    ],
  }
  const internet = {
    id: 'i1',
    name: 'Internet',
    variableAmount: false,
    installments: [month(3, 9990)],
  }
  const water = {
    id: 'w1',
    name: 'Água',
    variableAmount: true,
    installments: [month(2, 8000, { paidAt: paid }), month(3, 8000, { isEstimated: false })],
  }

  it('lists overdue and soon-due estimated months of variable expenses only', () => {
    expect(pendingEstimates([energy, internet, water], '2026-12-04')).toEqual([
      {
        fixedExpenseId: 'e1',
        name: 'Energia',
        number: 2,
        dueDate: '2026-11-10',
        amount: 25000,
        isOverdue: true,
      },
      {
        fixedExpenseId: 'e1',
        name: 'Energia',
        number: 3,
        dueDate: '2026-12-10',
        amount: 25000,
        isOverdue: false,
      },
    ])
  })

  it('respects the window boundary', () => {
    expect(pendingEstimates([energy], '2026-12-02').map(p => p.number)).toEqual([2])
    expect(pendingEstimates([energy], '2026-12-03').map(p => p.number)).toEqual([2, 3])
  })
})
