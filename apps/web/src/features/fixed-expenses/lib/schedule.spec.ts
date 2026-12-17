import { describe, expect, it } from 'vitest'

import {
  countKindSwitchAffected,
  firstDueFromPaid,
  formatIsoDate,
  isDueByToday,
  isOverdue,
  lastDueOnOrBefore,
  lastInstallmentDate,
  nextDueOnOrAfter,
  toIsoDate,
} from './schedule'

describe('lastInstallmentDate', () => {
  it('returns 2029-01-07 for 37 installments starting 2026-01-07', () => {
    expect(toIsoDate(lastInstallmentDate(new Date(2026, 0, 7), 7, 37))).toBe('2029-01-07')
  })

  it('returns the first date for a single installment', () => {
    expect(toIsoDate(lastInstallmentDate(new Date(2026, 4, 10), 10, 1))).toBe('2026-05-10')
  })

  it('clamps day 31 to the end of a shorter month', () => {
    expect(toIsoDate(lastInstallmentDate(new Date(2027, 11, 31), 31, 3))).toBe('2028-02-29')
  })
})

describe('formatIsoDate', () => {
  it('formats without timezone shift', () => {
    expect(formatIsoDate('2026-12-07')).toBe('07/12/2026')
  })
})

describe('isOverdue', () => {
  it('compares against the local date', () => {
    const today = new Date(2026, 11, 1)
    expect(isOverdue('2026-11-07', today)).toBe(true)
    expect(isOverdue('2026-12-01', today)).toBe(false)
    expect(isOverdue('2026-12-07', today)).toBe(false)
  })
})

describe('isDueByToday', () => {
  it('includes installments due today', () => {
    const today = new Date(2026, 11, 7)
    expect(isDueByToday('2026-12-07', today)).toBe(true)
    expect(isDueByToday('2026-12-08', today)).toBe(false)
  })
})

describe('start date helpers', () => {
  const dec1 = new Date(2026, 11, 1)

  it('finds the next and the last due date around today', () => {
    expect(toIsoDate(nextDueOnOrAfter(dec1, 7))).toBe('2026-12-07')
    expect(toIsoDate(nextDueOnOrAfter(new Date(2026, 11, 10), 7))).toBe('2027-01-07')
    expect(toIsoDate(lastDueOnOrBefore(dec1, 7))).toBe('2026-11-07')
    expect(toIsoDate(lastDueOnOrBefore(new Date(2026, 11, 7), 7))).toBe('2026-12-07')
  })

  it('derives the first installment from the paid ones (real case: 11 paid → 07/01/2026)', () => {
    expect(toIsoDate(firstDueFromPaid(dec1, 7, 11))).toBe('2026-01-07')
    expect(toIsoDate(firstDueFromPaid(new Date(2026, 11, 10), 7, 12))).toBe('2026-01-07')
  })

  it('starts at the next due date when nothing was paid', () => {
    expect(toIsoDate(firstDueFromPaid(dec1, 7, 0))).toBe('2026-12-07')
  })

  it('clamps day 31 in short months', () => {
    expect(toIsoDate(nextDueOnOrAfter(new Date(2027, 1, 10), 31))).toBe('2027-02-28')
    expect(toIsoDate(firstDueFromPaid(new Date(2027, 2, 31), 31, 2))).toBe('2027-02-28')
  })
})

describe('countKindSwitchAffected', () => {
  const today = new Date(2026, 11, 4) // December 2026
  const months = [
    { dueDate: '2026-11-10', isEstimated: false, paidAt: '2026-11-10T12:00:00Z' },
    { dueDate: '2026-12-10', isEstimated: true, paidAt: null }, // current month
    { dueDate: '2027-01-10', isEstimated: true, paidAt: null },
    { dueDate: '2027-02-10', isEstimated: false, paidAt: '2026-12-01T12:00:00Z' }, // paid ahead
    { dueDate: '2027-03-10', isEstimated: false, paidAt: null },
  ]

  it('to variable counts unpaid months after the current one', () => {
    expect(countKindSwitchAffected(months, true, today)).toBe(2)
  })

  it('to fixed counts unpaid estimated months', () => {
    expect(countKindSwitchAffected(months, false, today)).toBe(2)
  })
})
