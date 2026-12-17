import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  CardHasActivePurchasesError,
  CardNotFoundError,
} from '@/modules/cards/domain/errors/cards.errors'
import type { ICardsRepository } from '@/modules/cards/domain/repositories/cards.repository.interface'

import { DeleteCardUseCase } from './delete-card.use-case'

const makeRepo = (overrides: Partial<ICardsRepository> = {}): ICardsRepository =>
  ({
    findById: vi.fn(),
    findAll: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    softDelete: vi.fn(),
    hasInstallmentsFromPeriod: vi.fn(),
    findPurchases: vi.fn(),
    findTotalAmountUsed: vi.fn(),
    findPaymentsTotalFromPeriod: vi.fn(),
    findInvoiceSnapshot: vi.fn(),
    findMonthTotalAmount: vi.fn(),
    findInvoicePaymentSummary: vi.fn(),
    ...overrides,
  }) as ICardsRepository

const fakeCard = {
  id: 'card-1',
  ownerUserId: 'user-1',
  name: 'Neon',
  limit: 500000,
  dueDay: 10,
  closingOffsetDays: 7,
  createdAt: new Date(),
}

describe('DeleteCardUseCase', () => {
  // "today" = 2026-12-02 → current invoice period for dueDay 10 is December (11)/2026
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 11, 2, 12))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('throws CardNotFoundError when card does not belong to user', async () => {
    const repo = makeRepo({ findById: vi.fn().mockResolvedValue(null) })

    await expect(new DeleteCardUseCase(repo).execute('card-x', 'user-1')).rejects.toThrow(
      CardNotFoundError,
    )
    expect(repo.softDelete).not.toHaveBeenCalled()
  })

  it('checks pending installments from the current invoice period onward', async () => {
    const repo = makeRepo({
      findById: vi.fn().mockResolvedValue(fakeCard),
      hasInstallmentsFromPeriod: vi.fn().mockResolvedValue(false),
    })

    await new DeleteCardUseCase(repo).execute('card-1', 'user-1')

    expect(repo.hasInstallmentsFromPeriod).toHaveBeenCalledWith('card-1', 11, 2026)
  })

  it('archives (soft deletes) a card whose installments are all in past invoices', async () => {
    const repo = makeRepo({
      findById: vi.fn().mockResolvedValue(fakeCard),
      hasInstallmentsFromPeriod: vi.fn().mockResolvedValue(false),
    })

    await new DeleteCardUseCase(repo).execute('card-1', 'user-1')

    // History (invoices, purchases, member payments) must survive: never a hard delete
    expect(repo.softDelete).toHaveBeenCalledWith('card-1')
  })

  it('blocks deletion when there are installments in current or future invoices', async () => {
    const repo = makeRepo({
      findById: vi.fn().mockResolvedValue(fakeCard),
      hasInstallmentsFromPeriod: vi.fn().mockResolvedValue(true),
    })

    await expect(new DeleteCardUseCase(repo).execute('card-1', 'user-1')).rejects.toThrow(
      CardHasActivePurchasesError,
    )
    expect(repo.softDelete).not.toHaveBeenCalled()
  })
})
