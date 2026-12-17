import { describe, expect, it, vi } from 'vitest'

import {
  PurchaseNotFoundError,
  SubscriptionChargeDeleteBlockedError,
} from '@/modules/purchases/domain/errors/purchases.errors'
import type { IPurchasesRepository } from '@/modules/purchases/domain/repositories/purchases.repository.interface'

import { DeletePurchaseMemberUseCase } from './delete-purchase-member.use-case'

const makeRepo = (target: { id: string; subscriptionId: string | null } | null) =>
  ({
    findPurchaseMemberByIdMemberAndOwner: vi.fn().mockResolvedValue(target),
    deletePurchaseMember: vi.fn(),
  }) as unknown as IPurchasesRepository

const run = (repo: IPurchasesRepository) =>
  new DeletePurchaseMemberUseCase(repo).execute('pm-1', 'member-1', 'user-1')

describe('DeletePurchaseMemberUseCase', () => {
  it('refuses to remove a member from a subscription charge and writes nothing (RF-24)', async () => {
    const repo = makeRepo({ id: 'pm-1', subscriptionId: 'sub-1' })
    await expect(run(repo)).rejects.toBeInstanceOf(SubscriptionChargeDeleteBlockedError)
    expect(repo.deletePurchaseMember).not.toHaveBeenCalled()
  })

  // Covers both a regular purchase and a charge whose subscription no longer exists.
  it('removes the member from a purchase not linked to a subscription', async () => {
    const repo = makeRepo({ id: 'pm-1', subscriptionId: null })
    await run(repo)
    expect(repo.deletePurchaseMember).toHaveBeenCalledWith('pm-1')
  })

  it('throws when the purchase member is not the user’s', async () => {
    const repo = makeRepo(null)
    await expect(run(repo)).rejects.toBeInstanceOf(PurchaseNotFoundError)
    expect(repo.deletePurchaseMember).not.toHaveBeenCalled()
  })
})
