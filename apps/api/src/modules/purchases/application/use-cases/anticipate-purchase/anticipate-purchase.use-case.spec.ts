import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  CardDoesNotSupportAnticipationError,
  InvalidAnticipateInstallmentError,
  InvalidPaidAmountError,
  NoUnpaidInstallmentsError,
  PurchaseNotFoundError,
} from '@/modules/purchases/domain/errors/purchases.errors'
import type { IPurchasesRepository } from '@/modules/purchases/domain/repositories/purchases.repository.interface'

import { AnticipatePurchaseUseCase } from './anticipate-purchase.use-case'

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

// 10x purchase, member's cota. Current invoice already passed for p1.
const pm = {
  id: 'pm-1',
  purchaseId: 'p-1',
  cardId: 'card-1',
  memberId: 'm-1',
  installmentsCount: 10,
  installmentAmount: 10000,
  anticipatedAt: null,
  card: { dueDay: 10, closingOffsetDays: 7, anticipationMode: 'gap' as const },
}

// future unpaid installments p3..p10 (p2 is the current month, excluded by repo)
const futures = Array.from({ length: 8 }, (_, i) => ({
  id: `i-${i + 3}`,
  number: i + 3,
  amount: 10000,
}))

const makeAnticipatableRepo = (
  mode: 'gap' | 'tail',
  relocate = vi.fn().mockResolvedValue(undefined),
) =>
  makeRepo({
    findPurchaseMemberWithCard: vi
      .fn()
      .mockResolvedValue({ ...pm, card: { ...pm.card, anticipationMode: mode } }),
    countPurchaseMembers: vi.fn().mockResolvedValue(1),
    findUnpaidFutureInstallments: vi.fn().mockResolvedValue(futures),
    relocateInstallmentsToCurrentInvoice: relocate,
    markPurchaseMemberAnticipated: vi.fn(),
  })

describe('AnticipatePurchaseUseCase', () => {
  describe('manual invoice closing', () => {
    afterEach(() => {
      vi.useRealTimers()
    })

    it('anchors on the invoice after a manually closed one', async () => {
      // 01/12/2026: December (closes 03/12) was closed manually on 28/11 → open invoice is Jan/2027
      vi.useFakeTimers()
      vi.setSystemTime(new Date(2026, 11, 1, 12))
      const relocate = vi.fn().mockResolvedValue(undefined)
      const repo = makeAnticipatableRepo('gap', relocate)
      repo.findManualClosings = vi
        .fn()
        .mockResolvedValue([{ month: 11, year: 2026, closedAt: '2026-11-28' }])

      await new AnticipatePurchaseUseCase(repo).execute('pm-1', 'u', { anticipateCount: 1 })

      expect(repo.findManualClosings).toHaveBeenCalledWith('card-1')
      expect(repo.findUnpaidFutureInstallments).toHaveBeenCalledWith('pm-1', 0, 2027)
      expect(relocate).toHaveBeenCalledWith(
        expect.objectContaining({ invoiceMonth: 0, invoiceYear: 2027, dueDay: 10 }),
      )
    })
  })

  it('throws PurchaseNotFoundError when pm not found', async () => {
    const repo = makeRepo({ findPurchaseMemberWithCard: vi.fn().mockResolvedValue(null) })
    const useCase = new AnticipatePurchaseUseCase(repo)
    await expect(useCase.execute('x', 'u', { anticipateCount: 1 })).rejects.toThrow(
      PurchaseNotFoundError,
    )
  })

  it('throws when card mode is none', async () => {
    const repo = makeRepo({
      findPurchaseMemberWithCard: vi
        .fn()
        .mockResolvedValue({ ...pm, card: { ...pm.card, anticipationMode: 'none' } }),
      countPurchaseMembers: vi.fn().mockResolvedValue(1),
    })
    const useCase = new AnticipatePurchaseUseCase(repo)
    await expect(useCase.execute('pm-1', 'u', { anticipateCount: 1 })).rejects.toThrow(
      CardDoesNotSupportAnticipationError,
    )
  })

  it('gap mode selects the FIRST N future installments', async () => {
    const relocate = vi.fn().mockResolvedValue(undefined)
    const repo = makeRepo({
      findPurchaseMemberWithCard: vi.fn().mockResolvedValue(pm),
      countPurchaseMembers: vi.fn().mockResolvedValue(1),
      findUnpaidFutureInstallments: vi.fn().mockResolvedValue(futures),
      relocateInstallmentsToCurrentInvoice: relocate,
      markPurchaseMemberAnticipated: vi.fn(),
    })
    const useCase = new AnticipatePurchaseUseCase(repo)

    await useCase.execute('pm-1', 'u', { anticipateCount: 2 })

    expect(relocate).toHaveBeenCalledWith(
      expect.objectContaining({ installmentIds: ['i-3', 'i-4'], cardId: 'card-1' }),
    )
  })

  it('tail mode selects the LAST N future installments', async () => {
    const relocate = vi.fn().mockResolvedValue(undefined)
    const repo = makeRepo({
      findPurchaseMemberWithCard: vi
        .fn()
        .mockResolvedValue({ ...pm, card: { ...pm.card, anticipationMode: 'tail' } }),
      countPurchaseMembers: vi.fn().mockResolvedValue(1),
      findUnpaidFutureInstallments: vi.fn().mockResolvedValue(futures),
      relocateInstallmentsToCurrentInvoice: relocate,
      markPurchaseMemberAnticipated: vi.fn(),
    })
    const useCase = new AnticipatePurchaseUseCase(repo)

    await useCase.execute('pm-1', 'u', { anticipateCount: 2 })

    expect(relocate).toHaveBeenCalledWith(
      expect.objectContaining({ installmentIds: ['i-10', 'i-9'] }),
    )
  })

  it('throws NoUnpaidInstallmentsError when there are no future installments', async () => {
    const repo = makeRepo({
      findPurchaseMemberWithCard: vi.fn().mockResolvedValue(pm),
      countPurchaseMembers: vi.fn().mockResolvedValue(1),
      findUnpaidFutureInstallments: vi.fn().mockResolvedValue([]),
    })
    const useCase = new AnticipatePurchaseUseCase(repo)
    await expect(useCase.execute('pm-1', 'u', { anticipateCount: 1 })).rejects.toThrow(
      NoUnpaidInstallmentsError,
    )
  })

  it('throws InvalidAnticipateInstallmentError when N exceeds available', async () => {
    const repo = makeRepo({
      findPurchaseMemberWithCard: vi.fn().mockResolvedValue(pm),
      countPurchaseMembers: vi.fn().mockResolvedValue(1),
      findUnpaidFutureInstallments: vi.fn().mockResolvedValue([
        { id: 'i-9', number: 9, amount: 10000 },
        { id: 'i-10', number: 10, amount: 10000 },
      ]),
    })
    const useCase = new AnticipatePurchaseUseCase(repo)
    await expect(useCase.execute('pm-1', 'u', { anticipateCount: 5 })).rejects.toThrow(
      InvalidAnticipateInstallmentError,
    )
  })

  describe('paidAmount (discounted anticipation)', () => {
    it('without paidAmount keeps the full value and sends no paidAmounts', async () => {
      const relocate = vi.fn().mockResolvedValue(undefined)
      const useCase = new AnticipatePurchaseUseCase(makeAnticipatableRepo('gap', relocate))

      const result = await useCase.execute('pm-1', 'u', { anticipateCount: 3 })

      expect(relocate).toHaveBeenCalledWith(
        expect.objectContaining({ purchaseMemberId: 'pm-1', paidAmounts: undefined }),
      )
      expect(result).toEqual({
        anticipatedAmount: 30000,
        installmentsAnticipated: 3,
        fullAmount: 30000,
        discount: 0,
      })
    })

    it('throws InvalidPaidAmountError when paidAmount exceeds the full value', async () => {
      const relocate = vi.fn()
      const useCase = new AnticipatePurchaseUseCase(makeAnticipatableRepo('gap', relocate))

      await expect(
        useCase.execute('pm-1', 'u', { anticipateCount: 3, paidAmount: 30001 }),
      ).rejects.toThrow(InvalidPaidAmountError)
      expect(relocate).not.toHaveBeenCalled()
    })

    it('throws InvalidPaidAmountError when paidAmount cannot cover 1 cent per installment', async () => {
      const relocate = vi.fn()
      const useCase = new AnticipatePurchaseUseCase(makeAnticipatableRepo('gap', relocate))

      await expect(
        useCase.execute('pm-1', 'u', { anticipateCount: 3, paidAmount: 2 }),
      ).rejects.toThrow(InvalidPaidAmountError)
      expect(relocate).not.toHaveBeenCalled()
    })

    it('Nubank loan: 3 × R$ 572,43 paid with R$ 1.600,00 → discount R$ 117,29', async () => {
      const relocate = vi.fn().mockResolvedValue(undefined)
      const loanFutures = Array.from({ length: 9 }, (_, i) => ({
        id: `l-${i + 2}`,
        number: i + 2,
        amount: 57243,
      }))
      const useCase = new AnticipatePurchaseUseCase(
        makeRepo({
          findPurchaseMemberWithCard: vi
            .fn()
            .mockResolvedValue({ ...pm, installmentAmount: 57243 }),
          countPurchaseMembers: vi.fn().mockResolvedValue(1),
          findUnpaidFutureInstallments: vi.fn().mockResolvedValue(loanFutures),
          relocateInstallmentsToCurrentInvoice: relocate,
          markPurchaseMemberAnticipated: vi.fn(),
        }),
      )

      const result = await useCase.execute('pm-1', 'u', { anticipateCount: 3, paidAmount: 160000 })

      const { paidAmounts } = relocate.mock.calls[0][0]
      expect(paidAmounts.map((p: { amount: number }) => p.amount)).toEqual([53333, 53333, 53334])
      expect(result).toEqual({
        anticipatedAmount: 160000,
        installmentsAnticipated: 3,
        fullAmount: 171729,
        discount: 11729,
      })
    })

    it('accepts paidAmount equal to the full value (no discount)', async () => {
      const useCase = new AnticipatePurchaseUseCase(makeAnticipatableRepo('gap'))

      const result = await useCase.execute('pm-1', 'u', { anticipateCount: 3, paidAmount: 30000 })

      expect(result.discount).toBe(0)
    })

    it('gap mode: splits paidAmount across the first N, remainder on the highest number', async () => {
      const relocate = vi.fn().mockResolvedValue(undefined)
      const useCase = new AnticipatePurchaseUseCase(makeAnticipatableRepo('gap', relocate))

      const result = await useCase.execute('pm-1', 'u', { anticipateCount: 3, paidAmount: 25000 })

      expect(relocate).toHaveBeenCalledWith(
        expect.objectContaining({
          installmentIds: ['i-3', 'i-4', 'i-5'],
          paidAmounts: [
            { id: 'i-3', amount: 8333 },
            { id: 'i-4', amount: 8333 },
            { id: 'i-5', amount: 8334 },
          ],
        }),
      )
      expect(result).toEqual({
        anticipatedAmount: 25000,
        installmentsAnticipated: 3,
        fullAmount: 30000,
        discount: 5000,
      })
    })

    it('tail mode: splits paidAmount across the last N, remainder on the highest number', async () => {
      const relocate = vi.fn().mockResolvedValue(undefined)
      const useCase = new AnticipatePurchaseUseCase(makeAnticipatableRepo('tail', relocate))

      await useCase.execute('pm-1', 'u', { anticipateCount: 2, paidAmount: 15001 })

      expect(relocate).toHaveBeenCalledWith(
        expect.objectContaining({
          installmentIds: ['i-10', 'i-9'],
          paidAmounts: [
            { id: 'i-10', amount: 7501 },
            { id: 'i-9', amount: 7500 },
          ],
        }),
      )
    })
  })
})
