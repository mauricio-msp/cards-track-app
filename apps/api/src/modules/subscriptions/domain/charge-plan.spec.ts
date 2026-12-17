import { describe, expect, it } from 'vitest'

import {
  billingPeriodOf,
  chargeDate,
  pendingChargePeriods,
  planSubscriptionCharges,
  type SubscriptionToPlan,
  toBillingPeriod,
} from './charge-plan'

const sub = (overrides: Partial<SubscriptionToPlan> = {}): SubscriptionToPlan => ({
  billingDay: 5,
  activeSince: new Date(2026, 8, 1, 10), // 01/09/2026
  lastChargedPeriod: null,
  // December/2026 closes naturally on 03/12
  card: { dueDay: 10, closingOffsetDays: 7 },
  ...overrides,
})

const periods = (list: { month: number; year: number }[]) => list.map(toBillingPeriod)

describe('toBillingPeriod', () => {
  it('formats as YYYY-MM with 1-based month', () => {
    expect(toBillingPeriod({ month: 0, year: 2027 })).toBe('2027-01')
    expect(toBillingPeriod({ month: 11, year: 2026 })).toBe('2026-12')
  })
})

describe('billingPeriodOf', () => {
  it('is the calendar month of the date, not of its invoice', () => {
    expect(billingPeriodOf(new Date(2026, 9, 5))).toBe('2026-10')
    expect(billingPeriodOf(new Date(2026, 11, 31, 23, 59))).toBe('2026-12')
  })
})

describe('chargeDate', () => {
  it('uses the billing day of the period', () => {
    expect(chargeDate({ month: 11, year: 2026 }, 5)).toBe('2026-12-05')
  })

  it('clamps day 31 to the last day of February (non-leap and leap)', () => {
    expect(chargeDate({ month: 1, year: 2027 }, 31)).toBe('2027-02-28')
    expect(chargeDate({ month: 1, year: 2028 }, 31)).toBe('2028-02-29')
  })

  it('clamps day 31 in 30-day months', () => {
    expect(chargeDate({ month: 3, year: 2027 }, 31)).toBe('2027-04-30')
  })
})

describe('pendingChargePeriods', () => {
  const today = new Date(2026, 11, 17, 18) // 17/12/2026

  it('without previous charges starts at the activeSince month', () => {
    expect(periods(pendingChargePeriods(sub(), today))).toEqual([
      '2026-09',
      '2026-10',
      '2026-11',
      '2026-12',
    ])
  })

  it('catches up every month after the last charge', () => {
    expect(periods(pendingChargePeriods(sub({ lastChargedPeriod: '2026-09' }), today))).toEqual([
      '2026-10',
      '2026-11',
      '2026-12',
    ])
  })

  it('returns nothing when the current month is already charged', () => {
    expect(pendingChargePeriods(sub({ lastChargedPeriod: '2026-12' }), today)).toEqual([])
  })

  it('crosses the year boundary', () => {
    const jan = new Date(2027, 0, 20)
    expect(periods(pendingChargePeriods(sub({ lastChargedPeriod: '2026-11' }), jan))).toEqual([
      '2026-12',
      '2027-01',
    ])
  })

  it('skips the current month before its billing day and includes it on the day', () => {
    const s = sub({ billingDay: 20, lastChargedPeriod: '2026-11' })
    expect(pendingChargePeriods(s, new Date(2026, 11, 19, 23))).toEqual([])
    expect(periods(pendingChargePeriods(s, new Date(2026, 11, 20, 0, 1)))).toEqual(['2026-12'])
  })

  it('never charges before activeSince, even inside its first month', () => {
    // active since 10/09, billing day 5 → 05/09 is before activation
    const s = sub({ activeSince: new Date(2026, 8, 10), billingDay: 5 })
    expect(periods(pendingChargePeriods(s, today))).toEqual(['2026-10', '2026-11', '2026-12'])
  })

  it('charges the activation day itself', () => {
    const s = sub({ activeSince: new Date(2026, 8, 5, 15), billingDay: 5 })
    expect(periods(pendingChargePeriods(s, today))[0]).toBe('2026-09')
  })

  it('on reactivation ignores the inactive months, even with an old last charge', () => {
    // last charged in March, inactive until reactivated on 01/11
    const s = sub({ lastChargedPeriod: '2026-03', activeSince: new Date(2026, 10, 1) })
    expect(periods(pendingChargePeriods(s, today))).toEqual(['2026-11', '2026-12'])
  })

  it('includes the current month on its last day when the billing day does not exist', () => {
    const s = sub({ billingDay: 31, lastChargedPeriod: '2027-01' })
    expect(pendingChargePeriods(s, new Date(2027, 1, 27))).toEqual([])
    expect(periods(pendingChargePeriods(s, new Date(2027, 1, 28)))).toEqual(['2027-02'])
  })

  it('rejects a malformed last charged period instead of silently restarting', () => {
    expect(() => pendingChargePeriods(sub({ lastChargedPeriod: '2026-13' }), today)).toThrow(
      /Invalid billing period/,
    )
  })

  it('returns nothing for a subscription activated in the future', () => {
    expect(pendingChargePeriods(sub({ activeSince: new Date(2027, 0, 1) }), today)).toEqual([])
  })
})

describe('planSubscriptionCharges', () => {
  const today = new Date(2026, 11, 17)

  it('plans each pending period with its charge date and invoice', () => {
    // 02/12: December (closes 03/12) is still open.
    expect(
      planSubscriptionCharges(
        sub({ billingDay: 1, lastChargedPeriod: '2026-11' }),
        new Date(2026, 11, 2),
        [],
      ),
    ).toEqual([
      // 01/12 is before December's closing (03/12) → December invoice
      { period: '2026-12', chargeDate: '2026-12-01', invoiceMonth: 11, invoiceYear: 2026 },
    ])
  })

  // A catch-up never changes an invoice that already closed or was paid: the charge keeps
  // its own date but is billed in the first invoice still open today.
  it('sends catch-up charges whose invoice already closed to the first open invoice', () => {
    expect(
      planSubscriptionCharges(sub({ billingDay: 1, lastChargedPeriod: '2026-09' }), today, []),
    ).toEqual([
      // October and November invoices are paid, December closed on 03/12 → January
      { period: '2026-10', chargeDate: '2026-10-01', invoiceMonth: 0, invoiceYear: 2027 },
      { period: '2026-11', chargeDate: '2026-11-01', invoiceMonth: 0, invoiceYear: 2027 },
      { period: '2026-12', chargeDate: '2026-12-01', invoiceMonth: 0, invoiceYear: 2027 },
    ])
  })

  it('skips the current invoice when it was closed manually before its regular closing', () => {
    const plans = planSubscriptionCharges(
      sub({ billingDay: 1, lastChargedPeriod: '2026-10' }),
      new Date(2026, 11, 2),
      [{ month: 11, year: 2026, closedAt: '2026-12-01' }],
    )
    expect(plans).toEqual([
      { period: '2026-11', chargeDate: '2026-11-01', invoiceMonth: 0, invoiceYear: 2027 },
      { period: '2026-12', chargeDate: '2026-12-01', invoiceMonth: 0, invoiceYear: 2027 },
    ])
  })

  it('sends a charge after the regular closing to the next invoice', () => {
    const [plan] = planSubscriptionCharges(
      sub({ billingDay: 15, lastChargedPeriod: '2026-11' }),
      today,
      [],
    )
    expect(plan).toEqual({
      period: '2026-12',
      chargeDate: '2026-12-15',
      invoiceMonth: 0,
      invoiceYear: 2027,
    })
  })

  it('sends a charge inside a manual closing window to the next invoice', () => {
    const [plan] = planSubscriptionCharges(
      sub({ billingDay: 1, lastChargedPeriod: '2026-11' }),
      today,
      [{ month: 11, year: 2026, closedAt: '2026-11-28' }],
    )
    expect(plan).toMatchObject({ period: '2026-12', invoiceMonth: 0, invoiceYear: 2027 })
  })

  it('keeps the billing period of the charge date even when the invoice is another month', () => {
    const [plan] = planSubscriptionCharges(
      sub({ billingDay: 31, lastChargedPeriod: '2027-01' }),
      // 01/03: March (closes 03/03) is still open.
      new Date(2027, 2, 1),
      [],
    )
    expect(plan).toMatchObject({
      period: '2027-02',
      chargeDate: '2027-02-28',
      invoiceMonth: 2,
      invoiceYear: 2027,
    })
  })
})
