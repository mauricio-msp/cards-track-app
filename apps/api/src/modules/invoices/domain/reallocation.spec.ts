import { describe, expect, it } from 'vitest'

import { planInstallmentShifts, selectPurchasesToMove } from './reallocation'

// December/2026: closed manually on 28/11, natural closing on 03/12
const window = { from: '2026-11-28', to: '2026-12-03' }

describe('selectPurchasesToMove', () => {
  const purchases = [
    { id: 'before', purchaseDate: '2026-11-27', kind: 'purchase' as const },
    { id: 'on-closing-day', purchaseDate: '2026-11-28', kind: 'purchase' as const },
    { id: 'inside', purchaseDate: '2026-12-02', kind: 'purchase' as const },
    { id: 'on-natural-closing', purchaseDate: '2026-12-03', kind: 'purchase' as const },
    { id: 'loan-inside', purchaseDate: '2026-12-01', kind: 'loan' as const },
  ]

  it('moves a single-installment (à vista) purchase dated in the window', () => {
    const cash = [{ id: 'cash', purchaseDate: '2026-11-30', kind: 'purchase' as const }]
    expect(selectPurchasesToMove(cash, window).map(p => p.id)).toEqual(['cash'])
  })

  it('moves a subscription charge launched in advance with a future date inside the window', () => {
    // The job dates this month's charge on the billing day, possibly ahead of today
    const subscriptionCharge = [
      {
        id: 'sub-charge',
        purchaseDate: '2026-12-02',
        kind: 'purchase' as const,
        subscriptionId: 'sub-1',
      },
    ]
    expect(selectPurchasesToMove(subscriptionCharge, window).map(p => p.id)).toEqual(['sub-charge'])
  })

  it('keeps only regular purchases dated in [from, to)', () => {
    expect(selectPurchasesToMove(purchases, window).map(p => p.id)).toEqual([
      'on-closing-day',
      'inside',
    ])
  })

  it('never moves loans, which follow their charge date', () => {
    expect(selectPurchasesToMove(purchases, window).some(p => p.kind === 'loan')).toBe(false)
  })
})

describe('planInstallmentShifts', () => {
  const row = (id: string, month: number, year: number, anticipated = false) => ({
    id,
    month,
    year,
    anticipatedAt: anticipated ? new Date(2026, 10, 20) : null,
  })

  it('moves every installment of a 3x purchase one invoice forward, across the year', () => {
    const shifts = planInstallmentShifts(
      [row('i1', 11, 2026), row('i2', 0, 2027), row('i3', 1, 2027)],
      1,
    )
    expect(shifts).toEqual([
      { month: 0, year: 2027, installmentIds: ['i1'] },
      { month: 1, year: 2027, installmentIds: ['i2'] },
      { month: 2, year: 2027, installmentIds: ['i3'] },
    ])
  })

  it('leaves anticipated installments where they are', () => {
    const shifts = planInstallmentShifts([row('i1', 11, 2026), row('i2', 11, 2026, true)], 1)
    expect(shifts).toEqual([{ month: 0, year: 2027, installmentIds: ['i1'] }])
  })

  it('groups installments landing in the same invoice', () => {
    const shifts = planInstallmentShifts([row('a', 0, 2027), row('b', 0, 2027)], -1)
    expect(shifts).toEqual([{ month: 11, year: 2026, installmentIds: ['a', 'b'] }])
  })

  it('closing then reopening restores the original invoices', () => {
    const original = [row('i1', 11, 2026), row('i2', 0, 2027), row('i3', 1, 2027)]
    const forward = planInstallmentShifts(original, 1)
    const moved = forward.flatMap(s => s.installmentIds.map(id => row(id, s.month, s.year)))
    const back = planInstallmentShifts(moved, -1)
    const restored = back
      .flatMap(s => s.installmentIds.map(id => ({ id, month: s.month, year: s.year })))
      .sort((a, b) => a.id.localeCompare(b.id))
    expect(restored).toEqual(original.map(({ id, month, year }) => ({ id, month, year })))
  })
})
