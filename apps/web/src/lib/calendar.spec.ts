import { describe, expect, it } from 'vitest'

import { calendarNavRange } from '@/lib/calendar'

describe('calendarNavRange', () => {
  it('reaches years ahead of the current one (not capped at December)', () => {
    const { startMonth, endMonth } = calendarNavRange(new Date(2026, 11, 4))
    expect(startMonth).toEqual(new Date(2016, 0, 1))
    expect(endMonth).toEqual(new Date(2036, 11, 1))
  })
})
