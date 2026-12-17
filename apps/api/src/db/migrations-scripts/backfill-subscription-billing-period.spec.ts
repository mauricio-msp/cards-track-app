import { describe, expect, it } from 'vitest'

import {
  findDuplicateCharges,
  type SubscriptionChargeRow,
} from './backfill-subscription-billing-period'

const row = (overrides: Partial<SubscriptionChargeRow>): SubscriptionChargeRow => ({
  id: 'p-1',
  subscriptionId: 'sub-1',
  billingPeriod: '2026-11',
  description: 'Streaming',
  purchaseDate: '2026-11-05',
  ...overrides,
})

describe('findDuplicateCharges', () => {
  it('returns nothing when every subscription has one charge per period', () => {
    expect(
      findDuplicateCharges([
        row({ id: 'p-1', billingPeriod: '2026-10', purchaseDate: '2026-10-05' }),
        row({ id: 'p-2', billingPeriod: '2026-11' }),
      ]),
    ).toEqual([])
  })

  it('groups two charges of the same subscription in the same period', () => {
    expect(
      findDuplicateCharges([
        row({ id: 'p-1', purchaseDate: '2026-11-01' }),
        row({ id: 'p-2', purchaseDate: '2026-11-05' }),
      ]),
    ).toEqual([
      {
        subscriptionId: 'sub-1',
        billingPeriod: '2026-11',
        charges: [
          { id: 'p-1', description: 'Streaming', purchaseDate: '2026-11-01' },
          { id: 'p-2', description: 'Streaming', purchaseDate: '2026-11-05' },
        ],
      },
    ])
  })

  it('does not treat the same period of different subscriptions as duplicate', () => {
    expect(
      findDuplicateCharges([
        row({ id: 'p-1', subscriptionId: 'sub-1' }),
        row({ id: 'p-2', subscriptionId: 'sub-2' }),
      ]),
    ).toEqual([])
  })

  it('ignores rows without subscription or period', () => {
    expect(
      findDuplicateCharges([
        row({ id: 'p-1', subscriptionId: null }),
        row({ id: 'p-2', subscriptionId: null }),
        row({ id: 'p-3', billingPeriod: null }),
        row({ id: 'p-4', billingPeriod: null }),
      ]),
    ).toEqual([])
  })

  it('orders groups by period, then subscription', () => {
    const result = findDuplicateCharges([
      row({ id: 'a', subscriptionId: 'sub-2', billingPeriod: '2026-11' }),
      row({ id: 'b', subscriptionId: 'sub-2', billingPeriod: '2026-11' }),
      row({ id: 'c', subscriptionId: 'sub-1', billingPeriod: '2026-11' }),
      row({ id: 'd', subscriptionId: 'sub-1', billingPeriod: '2026-11' }),
      row({ id: 'e', subscriptionId: 'sub-3', billingPeriod: '2026-10' }),
      row({ id: 'f', subscriptionId: 'sub-3', billingPeriod: '2026-10' }),
    ])
    expect(result.map(g => `${g.billingPeriod}/${g.subscriptionId}`)).toEqual([
      '2026-10/sub-3',
      '2026-11/sub-1',
      '2026-11/sub-2',
    ])
  })
})
