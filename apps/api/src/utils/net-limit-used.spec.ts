import { describe, expect, it } from 'vitest'

import { netLimitUsed } from './net-limit-used'

describe('netLimitUsed', () => {
  it('frees limit by the amount paid in advance', () => {
    expect(netLimitUsed(420000, 120000)).toBe(300000)
  })

  it('never goes below zero', () => {
    expect(netLimitUsed(50000, 80000)).toBe(0)
  })
})
