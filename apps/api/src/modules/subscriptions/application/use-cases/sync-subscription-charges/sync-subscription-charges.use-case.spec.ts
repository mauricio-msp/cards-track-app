import { describe, expect, it, vi } from 'vitest'

import type { PlannedCharge } from '@/modules/subscriptions/domain/charge-plan'
import type {
  ISubscriptionsRepository,
  SubscriptionForSync,
} from '@/modules/subscriptions/domain/repositories/subscriptions.repository.interface'

import { SyncSubscriptionChargesUseCase } from './sync-subscription-charges.use-case'

const today = new Date(2026, 11, 17, 18) // 17/12/2026

const sub = (overrides: Partial<SubscriptionForSync> = {}): SubscriptionForSync => ({
  id: 'sub-1',
  userId: 'user-1',
  cardId: 'card-1',
  memberId: 'member-1',
  name: 'Streaming',
  amount: 3990,
  billingDay: 5,
  activeSince: new Date(2026, 8, 1),
  lastChargedPeriod: '2026-11',
  card: { dueDay: 10, closingOffsetDays: 7 },
  ...overrides,
})

const makeRepo = (overrides: Partial<ISubscriptionsRepository> = {}): ISubscriptionsRepository =>
  ({
    findCardByOwner: vi.fn(),
    findActiveMemberById: vi.fn(),
    findById: vi.fn(),
    findAll: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    deactivate: vi.fn(),
    findActiveForSync: vi.fn().mockResolvedValue([]),
    findManualClosingsByCards: vi.fn().mockResolvedValue(new Map()),
    insertCharge: vi.fn().mockResolvedValue(true),
    ...overrides,
  }) as ISubscriptionsRepository

const run = (repo: ISubscriptionsRepository, userId?: string) =>
  new SyncSubscriptionChargesUseCase(repo, () => today).execute({ userId })

const insertedPeriods = (repo: ISubscriptionsRepository) =>
  vi
    .mocked(repo.insertCharge)
    .mock.calls.map(
      ([s, charge]: [SubscriptionForSync, PlannedCharge]) => `${s.id}:${charge.period}`,
    )

describe('SyncSubscriptionChargesUseCase', () => {
  it('filters subscriptions by the given user', async () => {
    const repo = makeRepo()
    await run(repo, 'user-1')
    expect(repo.findActiveForSync).toHaveBeenCalledWith('user-1')
  })

  it('syncs every user when no user is given (daily job)', async () => {
    const repo = makeRepo()
    await run(repo)
    expect(repo.findActiveForSync).toHaveBeenCalledWith(undefined)
  })

  it('does nothing without active subscriptions', async () => {
    const repo = makeRepo()
    expect(await run(repo)).toEqual({ created: 0, failed: 0, failures: [] })
    expect(repo.findManualClosingsByCards).not.toHaveBeenCalled()
  })

  it('inserts every pending period, oldest first, with its invoice', async () => {
    const repo = makeRepo({
      findActiveForSync: vi.fn().mockResolvedValue([sub({ lastChargedPeriod: '2026-09' })]),
    })

    expect(await run(repo)).toEqual({ created: 3, failed: 0, failures: [] })
    expect(insertedPeriods(repo)).toEqual(['sub-1:2026-10', 'sub-1:2026-11', 'sub-1:2026-12'])
    expect(vi.mocked(repo.insertCharge).mock.calls[2][1]).toEqual({
      period: '2026-12',
      chargeDate: '2026-12-05',
      // 05/12 is after December's closing (03/12) → January invoice
      invoiceMonth: 0,
      invoiceYear: 2027,
    })
  })

  it('loads manual closings once per card and applies them per subscription', async () => {
    const repo = makeRepo({
      findActiveForSync: vi
        .fn()
        .mockResolvedValue([
          sub({ id: 'sub-1', cardId: 'card-1', billingDay: 1 }),
          sub({ id: 'sub-2', cardId: 'card-1', billingDay: 1 }),
          sub({ id: 'sub-3', cardId: 'card-2', billingDay: 1 }),
        ]),
      findManualClosingsByCards: vi
        .fn()
        .mockResolvedValue(
          new Map([['card-2', [{ month: 0, year: 2027, closedAt: '2026-12-15' }]]]),
        ),
    })

    await run(repo)

    expect(repo.findManualClosingsByCards).toHaveBeenCalledWith(['card-1', 'card-2'])
    const invoices = vi
      .mocked(repo.insertCharge)
      .mock.calls.map(([s, c]: [SubscriptionForSync, PlannedCharge]) => [s.id, c.invoiceMonth])
    // The 01/12 charge's December invoice already closed (03/12): first open invoice.
    expect(invoices).toEqual([
      ['sub-1', 0],
      ['sub-2', 0],
      ['sub-3', 1], // card-2's January invoice closed manually on 15/12 → February
    ])
  })

  it('does not count periods another sync already charged', async () => {
    const repo = makeRepo({
      findActiveForSync: vi.fn().mockResolvedValue([sub({ lastChargedPeriod: '2026-10' })]),
      insertCharge: vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true),
    })

    expect(await run(repo)).toMatchObject({ created: 1, failed: 0 })
  })

  it('keeps syncing other subscriptions when one fails (RF-11)', async () => {
    const boom = new Error('db down')
    const repo = makeRepo({
      findActiveForSync: vi.fn().mockResolvedValue([sub({ id: 'sub-1' }), sub({ id: 'sub-2' })]),
      insertCharge: vi
        .fn()
        .mockImplementation((s: SubscriptionForSync) =>
          s.id === 'sub-1' ? Promise.reject(boom) : Promise.resolve(true),
        ),
    })

    expect(await run(repo)).toEqual({
      created: 1,
      failed: 1,
      failures: [{ subscriptionId: 'sub-1', period: '2026-12', error: boom }],
    })
  })

  it('stops a subscription at its first failed period so no month is skipped', async () => {
    const repo = makeRepo({
      findActiveForSync: vi.fn().mockResolvedValue([sub({ lastChargedPeriod: '2026-09' })]),
      insertCharge: vi
        .fn()
        .mockResolvedValueOnce(true)
        .mockRejectedValueOnce(new Error('boom'))
        .mockResolvedValue(true),
    })

    expect(await run(repo)).toMatchObject({ created: 1, failed: 1 })
    expect(insertedPeriods(repo)).toEqual(['sub-1:2026-10', 'sub-1:2026-11'])
  })

  it('reports a subscription whose plan cannot be computed and keeps going', async () => {
    const repo = makeRepo({
      findActiveForSync: vi
        .fn()
        .mockResolvedValue([sub({ id: 'bad', lastChargedPeriod: 'garbage' }), sub({ id: 'ok' })]),
    })

    const result = await run(repo)

    expect(result).toMatchObject({ created: 1, failed: 1 })
    expect(result.failures[0]).toMatchObject({ subscriptionId: 'bad', period: null })
    expect(insertedPeriods(repo)).toEqual(['ok:2026-12'])
  })
})
