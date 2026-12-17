import { describe, expect, it } from 'vitest'

import { buildSpendStats, FIXED_EXPENSE_COLOR } from './build-spend-stats'

describe('buildSpendStats', () => {
  it('sums cards and fixed expenses into the month total', () => {
    const { total, stats } = buildSpendStats([
      { key: 'card-nubank', name: 'nubank', amount: 643555, color: '#8a05be' },
      { key: 'card-digio', name: 'digio', amount: 28109, color: '#0a2a5c' },
      { key: 'fixed-1', name: 'Financiamento', amount: 208084, color: FIXED_EXPENSE_COLOR },
    ])

    expect(total).toBe(643555 + 28109 + 208084)
    expect(stats.map(s => s.name)).toEqual(['nubank', 'Financiamento', 'digio'])
    expect(stats.find(s => s.name === 'Financiamento')?.percentage).toBe(24)
  })

  it('drops sources with no share and handles an empty month', () => {
    expect(buildSpendStats([])).toEqual({ total: 0, stats: [] })
    expect(buildSpendStats([{ key: 'a', name: 'a', amount: 0, color: '#000' }]).stats).toEqual([])
  })
})
