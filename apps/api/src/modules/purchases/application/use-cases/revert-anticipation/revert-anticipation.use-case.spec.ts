import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  AnticipatedInstallmentPaidError,
  AnticipationInvoiceClosedError,
  NoAnticipatedInstallmentsError,
  PurchaseNotFoundError,
} from '@/modules/purchases/domain/errors/purchases.errors'
import type {
  AnticipatedInstallment,
  IPurchasesRepository,
} from '@/modules/purchases/domain/repositories/purchases.repository.interface'

import { RevertAnticipationUseCase } from './revert-anticipation.use-case'

const makeRepo = (overrides: Partial<IPurchasesRepository> = {}): IPurchasesRepository =>
  ({
    findCardByOwner: vi.fn(),
    findManualClosings: vi.fn().mockResolvedValue([]),
    findActiveMembers: vi.fn(),
    getTotalUnpaid: vi.fn(),
    getPaymentsTotalFromPeriod: vi.fn().mockResolvedValue(0),
    createPurchase: vi.fn(),
    findPurchaseMemberByIdAndOwner: vi.fn(),
    deletePurchase: vi.fn(),
    findPurchaseMemberByIdMemberAndOwner: vi.fn(),
    deletePurchaseMember: vi.fn(),
    findPurchaseMemberWithCard: vi.fn(),
    countPurchaseMembers: vi.fn(),
    findUnpaidFutureInstallments: vi.fn(),
    relocateInstallmentsToCurrentInvoice: vi.fn(),
    markPurchaseMemberAnticipated: vi.fn(),
    findAnticipatedInstallments: vi.fn(),
    revertPurchaseMemberAnticipations: vi.fn(),
    ...overrides,
  }) as IPurchasesRepository

const pm = {
  id: 'pm-1',
  purchaseId: 'p-1',
  cardId: 'card-1',
  memberId: 'm-1',
  installmentsCount: 10,
  installmentAmount: 10000,
  anticipatedAt: new Date(),
  card: { dueDay: 10, closingOffsetDays: 7, anticipationMode: 'gap' as const },
}

// With "today" = 2026-10-06, dueDay 10 and closing 7 days before (Oct 3),
// the current open invoice competence is November 2026 (month 10, 0-based).
const CURRENT_MONTH = 10
const CURRENT_YEAR = 2026

const row = (overrides: Partial<AnticipatedInstallment> = {}): AnticipatedInstallment => ({
  id: 'i-3',
  amount: 10000,
  originalAmount: null,
  paidAt: null,
  invoiceMonth: CURRENT_MONTH,
  invoiceYear: CURRENT_YEAR,
  ...overrides,
})

describe('RevertAnticipationUseCase', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 9, 6, 12))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('treats a manually closed invoice as closed (current competence moves forward)', async () => {
    // November/2026 (natural closing 03/11) closed manually on 05/10 → open invoice is December
    const revert = vi.fn()
    const repo = makeRepo({
      findPurchaseMemberWithCard: vi.fn().mockResolvedValue(pm),
      findManualClosings: vi
        .fn()
        .mockResolvedValue([{ month: CURRENT_MONTH, year: CURRENT_YEAR, closedAt: '2026-10-05' }]),
      findAnticipatedInstallments: vi.fn().mockResolvedValue([row()]),
      revertPurchaseMemberAnticipations: revert,
    })

    await expect(new RevertAnticipationUseCase(repo).execute('pm-1', 'u')).rejects.toThrow(
      AnticipationInvoiceClosedError,
    )
    expect(repo.findManualClosings).toHaveBeenCalledWith('card-1')
    expect(revert).not.toHaveBeenCalled()
  })

  it('throws PurchaseNotFoundError when pm not found', async () => {
    const repo = makeRepo({ findPurchaseMemberWithCard: vi.fn().mockResolvedValue(null) })
    await expect(new RevertAnticipationUseCase(repo).execute('x', 'u')).rejects.toThrow(
      PurchaseNotFoundError,
    )
  })

  it('throws NoAnticipatedInstallmentsError when nothing is anticipated', async () => {
    const repo = makeRepo({
      findPurchaseMemberWithCard: vi.fn().mockResolvedValue(pm),
      findAnticipatedInstallments: vi.fn().mockResolvedValue([]),
    })
    await expect(new RevertAnticipationUseCase(repo).execute('pm-1', 'u')).rejects.toThrow(
      NoAnticipatedInstallmentsError,
    )
  })

  it('blocks when an anticipated installment is already paid', async () => {
    const revert = vi.fn()
    const repo = makeRepo({
      findPurchaseMemberWithCard: vi.fn().mockResolvedValue(pm),
      findAnticipatedInstallments: vi
        .fn()
        .mockResolvedValue([row(), row({ id: 'i-4', paidAt: new Date() })]),
      revertPurchaseMemberAnticipations: revert,
    })
    await expect(new RevertAnticipationUseCase(repo).execute('pm-1', 'u')).rejects.toThrow(
      AnticipatedInstallmentPaidError,
    )
    expect(revert).not.toHaveBeenCalled()
  })

  it('blocks when the invoice holding the installments is before the current competence', async () => {
    const revert = vi.fn()
    const repo = makeRepo({
      findPurchaseMemberWithCard: vi.fn().mockResolvedValue(pm),
      findAnticipatedInstallments: vi
        .fn()
        .mockResolvedValue([row({ invoiceMonth: CURRENT_MONTH - 1 })]),
      revertPurchaseMemberAnticipations: revert,
    })
    await expect(new RevertAnticipationUseCase(repo).execute('pm-1', 'u')).rejects.toThrow(
      AnticipationInvoiceClosedError,
    )
    expect(revert).not.toHaveBeenCalled()
  })

  it('reverts all anticipated installments when the invoice is still open', async () => {
    const revert = vi.fn().mockResolvedValue({ count: 2, restoredAmount: 19999 })
    const repo = makeRepo({
      findPurchaseMemberWithCard: vi.fn().mockResolvedValue(pm),
      findAnticipatedInstallments: vi
        .fn()
        .mockResolvedValue([row(), row({ id: 'i-4', amount: 9999 })]),
      revertPurchaseMemberAnticipations: revert,
    })

    const result = await new RevertAnticipationUseCase(repo).execute('pm-1', 'u')

    expect(revert).toHaveBeenCalledWith('pm-1')
    expect(result).toEqual({ installmentsReverted: 2, revertedAmount: 19999 })
  })

  it('reports the full (original) value when reverting a discounted anticipation', async () => {
    const revert = vi.fn().mockResolvedValue({ count: 3, restoredAmount: 171729 })
    const repo = makeRepo({
      findPurchaseMemberWithCard: vi.fn().mockResolvedValue(pm),
      // 3 × R$ 572,43 anticipated for R$ 1.600,00
      findAnticipatedInstallments: vi
        .fn()
        .mockResolvedValue([
          row({ id: 'i-2', amount: 53333, originalAmount: 57243 }),
          row({ id: 'i-3', amount: 53333, originalAmount: 57243 }),
          row({ id: 'i-4', amount: 53334, originalAmount: 57243 }),
        ]),
      revertPurchaseMemberAnticipations: revert,
    })

    const result = await new RevertAnticipationUseCase(repo).execute('pm-1', 'u')

    expect(result).toEqual({ installmentsReverted: 3, revertedAmount: 171729 })
  })

  it('still reverts when the card no longer supports anticipation', async () => {
    const revert = vi.fn().mockResolvedValue({ count: 1, restoredAmount: 10000 })
    const repo = makeRepo({
      findPurchaseMemberWithCard: vi
        .fn()
        .mockResolvedValue({ ...pm, card: { ...pm.card, anticipationMode: 'none' } }),
      findAnticipatedInstallments: vi.fn().mockResolvedValue([row()]),
      revertPurchaseMemberAnticipations: revert,
    })

    await new RevertAnticipationUseCase(repo).execute('pm-1', 'u')

    expect(revert).toHaveBeenCalledWith('pm-1')
  })

  it('compares competence across year boundaries', async () => {
    // "today" = 2026-12-20 → current competence January 2027 (month 0, 0-based).
    vi.setSystemTime(new Date(2026, 11, 20, 12))
    const blockedRevert = vi.fn()
    const repo = makeRepo({
      findPurchaseMemberWithCard: vi.fn().mockResolvedValue(pm),
      findAnticipatedInstallments: vi
        .fn()
        .mockResolvedValue([row({ invoiceMonth: 11, invoiceYear: 2026 })]),
      revertPurchaseMemberAnticipations: blockedRevert,
    })
    await expect(new RevertAnticipationUseCase(repo).execute('pm-1', 'u')).rejects.toThrow(
      AnticipationInvoiceClosedError,
    )
    expect(blockedRevert).not.toHaveBeenCalled()

    const revert = vi.fn().mockResolvedValue({ count: 1, restoredAmount: 10000 })
    const openRepo = makeRepo({
      findPurchaseMemberWithCard: vi.fn().mockResolvedValue(pm),
      findAnticipatedInstallments: vi
        .fn()
        .mockResolvedValue([row({ invoiceMonth: 0, invoiceYear: 2027 })]),
      revertPurchaseMemberAnticipations: revert,
    })
    await new RevertAnticipationUseCase(openRepo).execute('pm-1', 'u')
    expect(revert).toHaveBeenCalled()
  })
})
