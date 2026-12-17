import { describe, expect, it } from 'vitest'

import { addMonths, naturalClosingDate, toDateOnly } from './invoice-dates'

describe('naturalClosingDate', () => {
  it('subtracts the closing offset from the due date of the invoice month', () => {
    // December/2026 invoice, due day 10, closes 7 days before
    expect(toDateOnly(naturalClosingDate(11, 2026, 10, 7))).toBe('2026-12-03')
  })

  it('crosses into the previous month when the offset is larger than the due day', () => {
    // January/2027 invoice due on the 5th, closes 10 days before → 26/12/2026
    expect(toDateOnly(naturalClosingDate(0, 2027, 5, 10))).toBe('2026-12-26')
  })
})

describe('addMonths', () => {
  it('advances within the same year', () => {
    expect(addMonths({ month: 3, year: 2026 }, 1)).toEqual({ month: 4, year: 2026 })
  })

  it('rolls December into January of the next year', () => {
    expect(addMonths({ month: 11, year: 2026 }, 1)).toEqual({ month: 0, year: 2027 })
  })

  it('rolls January back into December of the previous year', () => {
    expect(addMonths({ month: 0, year: 2027 }, -1)).toEqual({ month: 11, year: 2026 })
  })

  it('handles multi-month jumps', () => {
    expect(addMonths({ month: 10, year: 2026 }, 14)).toEqual({ month: 0, year: 2028 })
  })
})

describe('toDateOnly', () => {
  it('formats using local date parts with zero padding', () => {
    expect(toDateOnly(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05')
  })
})
