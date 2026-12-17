import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { CardNotFoundError } from '@/modules/cards/domain/errors/cards.errors'
import {
  InvoiceNotManuallyClosedError,
  InvoiceReopenBlockedError,
  InvoiceReopenWindowExpiredError,
} from '@/modules/invoices/domain/errors/invoices.errors'
import type { IInvoicesRepository } from '@/modules/invoices/domain/repositories/invoices.repository.interface'

import { CloseInvoiceUseCase } from './close-invoice/close-invoice.use-case'
import { GetClosePreviewUseCase } from './get-close-preview/get-close-preview.use-case'
import { GetInvoiceUseCase } from './get-invoice/get-invoice.use-case'
import { ReopenInvoiceUseCase } from './reopen-invoice/reopen-invoice.use-case'

// Card: due on the 10th, closes 7 days before → December/2026 closes naturally on 03/12.
const card = { id: 'card-1', dueDay: 10, closingOffsetDays: 7 }
const DEC = { month: 11, year: 2026 }
const JAN = { month: 0, year: 2027 }
const decClosedOn28Nov = { ...DEC, closedAt: '2026-11-28' }

const makeRepo = (overrides: Partial<IInvoicesRepository> = {}): IInvoicesRepository => ({
  findCard: vi.fn().mockResolvedValue(card),
  findManualClosings: vi.fn().mockResolvedValue([]),
  findInvoice: vi.fn().mockResolvedValue(null),
  findGrossAndCredit: vi.fn().mockResolvedValue({ grossTotal: 420000, creditIn: 0 }),
  countPurchasesToMove: vi.fn().mockResolvedValue(0),
  closeInvoice: vi.fn().mockResolvedValue(0),
  reopenInvoice: vi.fn().mockResolvedValue(0),
  findPayments: vi.fn().mockResolvedValue([]),
  findPayment: vi.fn().mockResolvedValue(null),
  createPayment: vi.fn(),
  updatePayment: vi.fn(),
  deletePayment: vi.fn(),
  ...overrides,
})

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 11, 1, 12)) // 01/12/2026
})

afterEach(() => {
  vi.useRealTimers()
})

describe('GetInvoiceUseCase', () => {
  it('throws CardNotFoundError when the card is not the user’s', async () => {
    const repo = makeRepo({ findCard: vi.fn().mockResolvedValue(null) })
    await expect(new GetInvoiceUseCase(repo).execute('card-x', 'u')).rejects.toThrow(
      CardNotFoundError,
    )
  })

  it('defaults to the target period and exposes an open, closable invoice', async () => {
    const repo = makeRepo()
    const invoice = await new GetInvoiceUseCase(repo).execute('card-1', 'u')

    expect(repo.findGrossAndCredit).toHaveBeenCalledWith('card-1', DEC)
    expect(invoice).toEqual({
      month: 11,
      year: 2026,
      status: 'open',
      dueDate: '2026-12-10',
      closingDate: '2026-12-03',
      naturalClosingDate: '2026-12-03',
      closedManually: false,
      grossTotal: 420000,
      paymentsTotal: 0,
      netTotal: 420000,
      payments: [],
      canClose: true,
      canReopen: false,
      canAddPayment: true,
      canEditPayments: true,
      creditIn: 0,
      creditOut: 0,
    })
  })

  it('shows a manually closed invoice as reopenable and no longer closable or payable', async () => {
    const repo = makeRepo({
      findManualClosings: vi.fn().mockResolvedValue([decClosedOn28Nov]),
      findInvoice: vi.fn().mockResolvedValue({ id: 'inv-dec', closedAt: '2026-11-28' }),
    })
    const invoice = await new GetInvoiceUseCase(repo).execute('card-1', 'u', 11, 2026)

    expect(invoice).toMatchObject({
      status: 'closed',
      closingDate: '2026-11-28',
      closedManually: true,
      canClose: false,
      canReopen: true,
      canAddPayment: false,
    })
  })

  it('treats the next invoice as the open one after a manual closing', async () => {
    const repo = makeRepo({ findManualClosings: vi.fn().mockResolvedValue([decClosedOn28Nov]) })
    const invoice = await new GetInvoiceUseCase(repo).execute('card-1', 'u', 0, 2027)

    expect(invoice).toMatchObject({ status: 'open', canClose: true, canAddPayment: true })
  })

  it('exposes no actions on a past (paid) invoice', async () => {
    const repo = makeRepo()
    const invoice = await new GetInvoiceUseCase(repo).execute('card-1', 'u', 10, 2026)

    expect(invoice).toMatchObject({
      status: 'paid',
      canClose: false,
      canReopen: false,
      canAddPayment: false,
    })
  })

  it('does not offer reopening while the next invoice is also closed manually', async () => {
    const repo = makeRepo({
      findManualClosings: vi
        .fn()
        .mockResolvedValue([decClosedOn28Nov, { ...JAN, closedAt: '2026-11-30' }]),
      findInvoice: vi.fn().mockResolvedValue({ id: 'inv-dec', closedAt: '2026-11-28' }),
    })
    const invoice = await new GetInvoiceUseCase(repo).execute('card-1', 'u', 11, 2026)

    expect(invoice.canReopen).toBe(false)
  })

  it('does not offer reopening once the natural closing date has passed', async () => {
    vi.setSystemTime(new Date(2026, 11, 4, 12)) // 04/12, after the natural closing (03/12)
    const repo = makeRepo({
      findManualClosings: vi.fn().mockResolvedValue([decClosedOn28Nov]),
      findInvoice: vi.fn().mockResolvedValue({ id: 'inv-dec', closedAt: '2026-11-28' }),
    })
    const invoice = await new GetInvoiceUseCase(repo).execute('card-1', 'u', 11, 2026)

    expect(invoice.canReopen).toBe(false)
  })
})

describe('GetClosePreviewUseCase', () => {
  it('previews closing the open invoice today and the purchases it would move', async () => {
    const repo = makeRepo({ countPurchasesToMove: vi.fn().mockResolvedValue(3) })
    const preview = await new GetClosePreviewUseCase(repo).execute('card-1', 'u')

    expect(repo.countPurchasesToMove).toHaveBeenCalledWith('card-1', DEC, {
      from: '2026-12-01',
      to: '2026-12-03',
    })
    expect(preview).toEqual({
      month: 11,
      year: 2026,
      closingDate: '2026-12-01',
      naturalClosingDate: '2026-12-03',
      affectedPurchases: 3,
    })
  })
})

describe('CloseInvoiceUseCase', () => {
  it('throws CardNotFoundError for another user’s card', async () => {
    const repo = makeRepo({ findCard: vi.fn().mockResolvedValue(null) })
    await expect(new CloseInvoiceUseCase(repo).execute('card-1', 'u')).rejects.toThrow(
      CardNotFoundError,
    )
    expect(repo.closeInvoice).not.toHaveBeenCalled()
  })

  it('closes the open invoice today, moving purchases dated until the natural closing', async () => {
    const repo = makeRepo({ closeInvoice: vi.fn().mockResolvedValue(2) })
    const result = await new CloseInvoiceUseCase(repo).execute('card-1', 'u')

    expect(repo.closeInvoice).toHaveBeenCalledWith({
      cardId: 'card-1',
      dueDay: 10,
      period: DEC,
      window: { from: '2026-12-01', to: '2026-12-03' },
    })
    expect(result).toEqual({ month: 11, year: 2026, closedAt: '2026-12-01', affectedPurchases: 2 })
  })

  it('closes the next invoice when the current one was already closed manually (RF-8)', async () => {
    const repo = makeRepo({ findManualClosings: vi.fn().mockResolvedValue([decClosedOn28Nov]) })
    await new CloseInvoiceUseCase(repo).execute('card-1', 'u')

    expect(repo.closeInvoice).toHaveBeenCalledWith(
      expect.objectContaining({ period: JAN, window: { from: '2026-12-01', to: '2027-01-03' } }),
    )
  })
})

describe('ReopenInvoiceUseCase', () => {
  it('rejects an invoice that was not closed manually', async () => {
    const repo = makeRepo({ findInvoice: vi.fn().mockResolvedValue({ id: 'inv', closedAt: null }) })
    await expect(new ReopenInvoiceUseCase(repo).execute('card-1', 'u', DEC)).rejects.toThrow(
      InvoiceNotManuallyClosedError,
    )
  })

  it('rejects a missing invoice', async () => {
    const repo = makeRepo()
    await expect(new ReopenInvoiceUseCase(repo).execute('card-1', 'u', DEC)).rejects.toThrow(
      InvoiceNotManuallyClosedError,
    )
  })

  it('rejects reopening after the natural closing date', async () => {
    vi.setSystemTime(new Date(2026, 11, 3, 9))
    const repo = makeRepo({
      findManualClosings: vi.fn().mockResolvedValue([decClosedOn28Nov]),
      findInvoice: vi.fn().mockResolvedValue({ id: 'inv', closedAt: '2026-11-28' }),
    })
    await expect(new ReopenInvoiceUseCase(repo).execute('card-1', 'u', DEC)).rejects.toThrow(
      InvoiceReopenWindowExpiredError,
    )
    expect(repo.reopenInvoice).not.toHaveBeenCalled()
  })

  it('requires reopening the next invoice first when it was also closed manually', async () => {
    const repo = makeRepo({
      findManualClosings: vi
        .fn()
        .mockResolvedValue([decClosedOn28Nov, { ...JAN, closedAt: '2026-11-30' }]),
      findInvoice: vi.fn().mockResolvedValue({ id: 'inv', closedAt: '2026-11-28' }),
    })
    await expect(new ReopenInvoiceUseCase(repo).execute('card-1', 'u', DEC)).rejects.toThrow(
      InvoiceReopenBlockedError,
    )
  })

  it('moves back purchases dated from the manual closing until the natural closing', async () => {
    const repo = makeRepo({
      findManualClosings: vi.fn().mockResolvedValue([decClosedOn28Nov]),
      findInvoice: vi.fn().mockResolvedValue({ id: 'inv', closedAt: '2026-11-28' }),
      reopenInvoice: vi.fn().mockResolvedValue(4),
    })
    const result = await new ReopenInvoiceUseCase(repo).execute('card-1', 'u', DEC)

    expect(repo.reopenInvoice).toHaveBeenCalledWith({
      cardId: 'card-1',
      dueDay: 10,
      period: DEC,
      window: { from: '2026-11-28', to: '2026-12-03' },
    })
    expect(result).toEqual({ month: 11, year: 2026, affectedPurchases: 4 })
  })
})
