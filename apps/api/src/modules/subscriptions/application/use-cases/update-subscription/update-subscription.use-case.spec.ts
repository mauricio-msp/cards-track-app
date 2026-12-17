import { describe, expect, it, vi } from 'vitest'

import { SubscriptionNotFoundError } from '@/modules/subscriptions/domain/errors/subscriptions.errors'
import type { ISubscriptionsRepository } from '@/modules/subscriptions/domain/repositories/subscriptions.repository.interface'

import { UpdateSubscriptionUseCase } from './update-subscription.use-case'

const now = new Date(2026, 11, 17, 10)

const makeRepo = (active: boolean | null): ISubscriptionsRepository =>
  ({
    findById: vi.fn().mockResolvedValue(active === null ? null : { id: 'sub-1', active }),
    findCardByOwner: vi.fn().mockResolvedValue({ id: 'card-1' }),
    update: vi.fn(),
  }) as unknown as ISubscriptionsRepository

const run = (
  repo: ISubscriptionsRepository,
  data: Parameters<UpdateSubscriptionUseCase['execute']>[2],
) => new UpdateSubscriptionUseCase(repo, () => now).execute('sub-1', 'user-1', data)

describe('UpdateSubscriptionUseCase', () => {
  it('reactivation starts a new active stretch and clears the deleted mark', async () => {
    const repo = makeRepo(false)
    await run(repo, { active: true })
    expect(repo.update).toHaveBeenCalledWith('sub-1', {
      active: true,
      activeSince: now,
      deletedAt: null,
    })
  })

  it('does not touch activeSince when the subscription is already active', async () => {
    const repo = makeRepo(true)
    await run(repo, { active: true, amount: 4590 })
    expect(repo.update).toHaveBeenCalledWith('sub-1', { active: true, amount: 4590 })
  })

  it('does not touch activeSince on a regular update (e.g. price change)', async () => {
    const repo = makeRepo(false)
    await run(repo, { amount: 4590 })
    expect(repo.update).toHaveBeenCalledWith('sub-1', { amount: 4590 })
  })

  it('throws when the subscription does not belong to the user', async () => {
    const repo = makeRepo(null)
    await expect(run(repo, { active: true })).rejects.toBeInstanceOf(SubscriptionNotFoundError)
    expect(repo.update).not.toHaveBeenCalled()
  })
})
