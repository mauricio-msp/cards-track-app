import { describe, expect, it } from 'vitest'

import { buildSchedule, propagateEstimate, type ScheduleInstallment, summarize } from './schedule'

const REAL_AMOUNTS = [
  207000, 207000, 190232, 192488, 194622, 196802, 198911, 201300, 203476, 205800, 208084,
]

function realCase(): ScheduleInstallment[] {
  const schedule = buildSchedule({
    firstDueDate: '2026-01-07',
    dueDay: 7,
    installmentsCount: 37,
    amount: 207000,
  }).map(i => ({ ...i, paidAt: null as Date | null }))

  for (let n = 2; n <= REAL_AMOUNTS.length; n++) {
    const amount = REAL_AMOUNTS[n - 1]
    const target = schedule[n - 1]
    target.amount = amount
    target.isEstimated = false
    for (const number of propagateEstimate(schedule, n, amount)?.numbers ?? []) {
      schedule[number - 1].amount = amount
    }
  }
  for (const i of schedule) {
    if (i.dueDate <= '2026-11-07') i.paidAt = new Date('2026-11-07T12:00:00Z')
  }
  return schedule
}

describe('buildSchedule', () => {
  it('generates 37 monthly installments from 2026-01-07 to 2029-01-07', () => {
    const schedule = buildSchedule({
      firstDueDate: '2026-01-07',
      dueDay: 7,
      installmentsCount: 37,
      amount: 207000,
    })

    expect(schedule).toHaveLength(37)
    expect(schedule[0]).toEqual({
      number: 1,
      dueDate: '2026-01-07',
      amount: 207000,
      isEstimated: false,
    })
    expect(schedule[11].dueDate).toBe('2026-12-07')
    expect(schedule[36]).toEqual({
      number: 37,
      dueDate: '2029-01-07',
      amount: 207000,
      isEstimated: true,
    })
  })

  it('marks only the first installment as confirmed', () => {
    const schedule = buildSchedule({
      firstDueDate: '2026-01-07',
      dueDay: 7,
      installmentsCount: 3,
      amount: 100,
    })
    expect(schedule.map(i => i.isEstimated)).toEqual([false, true, true])
  })

  it('clamps due day 31 to the last day of shorter months (leap and non-leap)', () => {
    const schedule = buildSchedule({
      firstDueDate: '2027-12-31',
      dueDay: 31,
      installmentsCount: 4,
      amount: 100,
    })
    expect(schedule.map(i => i.dueDate)).toEqual([
      '2027-12-31',
      '2028-01-31',
      '2028-02-29',
      '2028-03-31',
    ])

    const nonLeap = buildSchedule({
      firstDueDate: '2026-01-31',
      dueDay: 31,
      installmentsCount: 2,
      amount: 100,
    })
    expect(nonLeap[1].dueDate).toBe('2026-02-28')
  })

  it('uses the due day even when the first date is earlier in the month', () => {
    const schedule = buildSchedule({
      firstDueDate: '2026-01-05',
      dueDay: 10,
      installmentsCount: 2,
      amount: 100,
    })
    expect(schedule.map(i => i.dueDate)).toEqual(['2026-01-10', '2026-02-10'])
  })
})

describe('propagateEstimate', () => {
  const item = (number: number, isEstimated: boolean, paidAt: Date | null = null) => ({
    number,
    isEstimated,
    paidAt,
  })

  it('updates every later estimated installment when none is confirmed', () => {
    const installments = [item(1, false), item(2, true), item(3, true)]

    expect(propagateEstimate(installments, 1, 150)).toEqual({
      numbers: [2, 3],
      amount: 150,
    })
  })

  it('stops at the next confirmed installment (out-of-order confirmation)', () => {
    const installments = [
      item(1, false),
      item(2, true),
      item(3, false),
      item(4, true),
      item(5, true),
    ]

    expect(propagateEstimate(installments, 1, 150)).toEqual({
      numbers: [2],
      amount: 150,
    })
  })

  it('never re-estimates paid installments', () => {
    const paid = new Date('2026-02-07T12:00:00Z')
    const installments = [item(1, false), item(2, true, paid), item(3, true)]

    expect(propagateEstimate(installments, 1, 150)).toEqual({
      numbers: [3],
      amount: 150,
    })
  })

  it('returns null when no later estimated installment exists', () => {
    expect(propagateEstimate([item(1, true)], 1, 2)).toBeNull()
  })
})

describe('summarize', () => {
  it('summarizes the real financing case on 2026-12-01', () => {
    const summary = summarize(realCase())

    expect(summary.totalCount).toBe(37)
    expect(summary.paidCount).toBe(11)
    expect(summary.paidAmount).toBe(REAL_AMOUNTS.reduce((a, b) => a + b, 0))
    expect(summary.remainingAmount).toBe(26 * 208084)
    expect(summary.hasEstimatedRemaining).toBe(true)
    expect(summary.nextInstallment).toEqual({
      number: 12,
      dueDate: '2026-12-07',
      amount: 208084,
      isEstimated: true,
    })
  })

  it('returns null next installment when everything is paid', () => {
    const summary = summarize([
      { number: 1, dueDate: '2026-01-01', amount: 10, isEstimated: false, paidAt: new Date() },
    ])
    expect(summary.nextInstallment).toBeNull()
    expect(summary.remainingAmount).toBe(0)
    expect(summary.hasEstimatedRemaining).toBe(false)
  })
})
