import { describe, expect, it } from 'vitest'

import {
  chargeWindow,
  planSubscriptionPurchases,
  selectMissingCharges,
} from './ensure-subscription-purchases.job'

const sub = (overrides: Partial<Parameters<typeof planSubscriptionPurchases>[0][number]> = {}) => ({
  id: 'sub-1',
  cardId: 'card-1',
  memberId: 'm-1',
  name: 'Streaming',
  amount: 3990,
  billingDay: 1,
  // December/2026 closes naturally on 03/12
  card: { dueDay: 10, closingOffsetDays: 7 },
  ...overrides,
})

const now = new Date(2026, 11, 2, 18) // 02/12/2026

describe('planSubscriptionPurchases', () => {
  it('bills the current month on the billing day, in the invoice of that date', () => {
    expect(planSubscriptionPurchases([sub()], now, new Map())).toEqual([
      { sub: sub(), invoiceMonth: 11, invoiceYear: 2026, purchaseDateStr: '2026-12-01' },
    ])
  })

  it('still bills a subscription charged after the regular closing (next invoice)', () => {
    const [plan] = planSubscriptionPurchases([sub({ billingDay: 15 })], now, new Map())
    expect(plan).toMatchObject({
      invoiceMonth: 0,
      invoiceYear: 2027,
      purchaseDateStr: '2026-12-15',
    })
  })

  it('bills a subscription charged inside a manual closing window into the next invoice', () => {
    const closings = new Map([['card-1', [{ month: 11, year: 2026, closedAt: '2026-11-28' }]]])
    const [plan] = planSubscriptionPurchases([sub({ billingDay: 1 })], now, closings)
    expect(plan).toMatchObject({
      invoiceMonth: 0,
      invoiceYear: 2027,
      purchaseDateStr: '2026-12-01',
    })
  })

  it('clamps the billing day to the last day of short months', () => {
    const feb = new Date(2027, 1, 10)
    const [plan] = planSubscriptionPurchases([sub({ billingDay: 31 })], feb, new Map())
    expect(plan.purchaseDateStr).toBe('2027-02-28')
  })

  it('ignores manual closings of other cards', () => {
    const closings = new Map([['card-2', [{ month: 11, year: 2026, closedAt: '2026-11-28' }]]])
    const [plan] = planSubscriptionPurchases([sub()], now, closings)
    expect(plan).toMatchObject({ invoiceMonth: 11, invoiceYear: 2026 })
  })
})

describe('chargeWindow', () => {
  it('covers the whole calendar month', () => {
    expect(chargeWindow(new Date(2026, 11, 2))).toEqual({ start: '2026-12-01', end: '2026-12-31' })
  })

  it('handles February (non-leap and leap years)', () => {
    expect(chargeWindow(new Date(2027, 1, 10)).end).toBe('2027-02-28')
    expect(chargeWindow(new Date(2028, 1, 10)).end).toBe('2028-02-29')
  })
})

describe('selectMissingCharges', () => {
  const planned = planSubscriptionPurchases(
    [sub({ id: 'sub-1', billingDay: 15 }), sub({ id: 'sub-2', billingDay: 1 })],
    now,
    new Map(),
  )

  it('does not recreate a charge already dated in the month, even if it landed in the next invoice', () => {
    // sub-1 charged on 15/12 → January invoice; still counts as December's charge
    const missing = selectMissingCharges(planned, new Set(['sub-1']))
    expect(missing.map(m => m.sub.id)).toEqual(['sub-2'])
  })

  it('creates every charge when none exist in the window (e.g. only last month was charged)', () => {
    const missing = selectMissingCharges(planned, new Set())
    expect(missing.map(m => m.sub.id)).toEqual(['sub-1', 'sub-2'])
  })

  it('ignores purchases without subscription', () => {
    expect(selectMissingCharges(planned, new Set([null])).length).toBe(2)
  })
})
