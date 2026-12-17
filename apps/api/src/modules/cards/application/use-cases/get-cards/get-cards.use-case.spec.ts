import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { ICardsRepository } from '@/modules/cards/domain/repositories/cards.repository.interface'

import { GetCardsUseCase } from './get-cards.use-case'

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

describe('GetCardsUseCase — currentInvoice (RF-20)', () => {
  it('reports the current invoice as open before its closing date', async () => {
    const repo = makeRepo({ findAll: vi.fn().mockResolvedValue([summary]) })
    const [card] = await new GetCardsUseCase(repo).execute('u')

    expect(repo.findInvoiceSnapshot).toHaveBeenCalledWith('card-1', 11, 2026)
    expect(card).toEqual({
      ...summary,
      currentInvoice: { status: 'open', closingDate: '2026-12-03', closedManually: false },
    })
  })

  it('reports a manually closed current invoice', async () => {
    const repo = makeRepo({
      findAll: vi.fn().mockResolvedValue([summary]),
      findInvoiceSnapshot: vi
        .fn()
        .mockResolvedValue({ closedAt: '2026-11-28', grossTotal: 420000, paymentsTotal: 0 }),
    })
    const [card] = await new GetCardsUseCase(repo).execute('u')

    expect(card.currentInvoice).toEqual({
      status: 'closed',
      closingDate: '2026-11-28',
      closedManually: true,
    })
  })

  it('reports the current invoice as paid when partial payments settle it', async () => {
    const repo = makeRepo({
      findAll: vi.fn().mockResolvedValue([summary]),
      findInvoiceSnapshot: vi
        .fn()
        .mockResolvedValue({ closedAt: null, grossTotal: 420000, paymentsTotal: 420000 }),
    })
    const [card] = await new GetCardsUseCase(repo).execute('u')

    expect(card.currentInvoice.status).toBe('paid')
  })
})
