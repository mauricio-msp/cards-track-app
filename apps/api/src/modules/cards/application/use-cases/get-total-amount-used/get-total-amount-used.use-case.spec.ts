import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { ICardsRepository } from '@/modules/cards/domain/repositories/cards.repository.interface'

import { GetTotalAmountUsedUseCase } from './get-total-amount-used.use-case'

const makeRepo = (overrides: Partial<ICardsRepository> = {}): ICardsRepository =>
  ({
    findById: vi.fn(),
    findAll: vi.fn().mockResolvedValue([]),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    hasInstallmentsFromPeriod: vi.fn(),
    findPurchases: vi.fn(),
    findTotalAmountUsed: vi.fn(),
    findPaymentsTotalFromPeriod: vi.fn().mockResolvedValue(0),
    findInvoiceSnapshot: vi
      .fn()
      .mockResolvedValue({ closedAt: null, grossTotal: 420000, paymentsTotal: 0 }),
    findMonthTotalAmount: vi.fn(),
    findInvoicePaymentSummary: vi.fn(),
    ...overrides,
  }) as ICardsRepository

const summary = {
  id: 'card-1',
  name: 'nubank',
  limit: 1000000,
  dueDay: 10,
  closingOffsetDays: 7,
  anticipationMode: 'gap' as const,
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 11, 1, 12)) // 01/12/2026 → December/2026 is current
})

afterEach(() => {
  vi.useRealTimers()
})

describe('GetTotalAmountUsedUseCase — net of partial payments (RF-11)', () => {
  it('frees limit by the amount paid in advance', async () => {
    const repo = makeRepo({
      findById: vi.fn().mockResolvedValue(summary),
      findTotalAmountUsed: vi.fn().mockResolvedValue(420000),
      findPaymentsTotalFromPeriod: vi.fn().mockResolvedValue(120000),
    })
    const used = await new GetTotalAmountUsedUseCase(repo).execute('card-1', 'u')

    expect(repo.findPaymentsTotalFromPeriod).toHaveBeenCalledWith('card-1', 11, 2026)
    expect(used).toBe(300000)
  })

  it('never goes below zero (payments covering loans, which do not use limit)', async () => {
    const repo = makeRepo({
      findById: vi.fn().mockResolvedValue(summary),
      findTotalAmountUsed: vi.fn().mockResolvedValue(50000),
      findPaymentsTotalFromPeriod: vi.fn().mockResolvedValue(80000),
    })
    expect(await new GetTotalAmountUsedUseCase(repo).execute('card-1', 'u')).toBe(0)
  })
})
