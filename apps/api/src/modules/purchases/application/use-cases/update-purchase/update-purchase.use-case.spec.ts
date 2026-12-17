import { describe, expect, it, vi } from 'vitest'

import {
  InsufficientCardLimitError,
  InvalidPurchaseEditError,
  PurchaseFinancialEditLockedError,
  PurchaseNotFoundError,
  PurchaseTargetInvoiceClosedError,
} from '@/modules/purchases/domain/errors/purchases.errors'
import type {
  IPurchasesRepository,
  PurchaseCard,
  PurchaseEditChanges,
  PurchaseForEdit,
} from '@/modules/purchases/domain/repositories/purchases.repository.interface'
import type { InvoiceBalance } from '@/utils/invoice-credit'
import type { ManualClosing } from '@/utils/resolve-invoice-competence'

import { type UpdatePurchaseInput, UpdatePurchaseUseCase } from './update-purchase.use-case'

// Card due on the 10th, closing 7 days before. On 17/12/2026 the December invoice is
// past due (paid), January (closes 03/01) is open and so is February.
const today = new Date(2026, 11, 17, 10)
const card: PurchaseCard = { id: 'card-1', limit: 100000, dueDay: 10, closingOffsetDays: 7 }

type Installment = PurchaseForEdit['installments'][number]
const inst = (overrides: Partial<Installment> = {}): Installment => ({
  amount: 10000,
  paidAt: null,
  anticipatedAt: null,
  month: 0,
  year: 2027,
  invoiceClosedAt: null,
  ...overrides,
})

const purchase = (overrides: Partial<PurchaseForEdit> = {}): PurchaseForEdit => ({
  purchaseId: 'p-1',
  cardId: 'card-1',
  card: { dueDay: 10, closingOffsetDays: 7 },
  description: 'Notebook',
  category: 'Eletrônicos',
  purchaseDate: '2026-12-15',
  installmentsCount: 2,
  kind: 'purchase',
  // 15/12 is after December's closing (03/12): January.
  firstInvoice: { month: 0, year: 2027 },
  subscriptionId: null,
  subscriptionAmount: null,
  members: [
    {
      purchaseMemberId: 'pm-1',
      memberId: 'm-1',
      name: 'Ana',
      amount: 20000,
      installmentAmount: 10000,
      startInstallment: 1,
      endInstallment: 2,
      anticipatedAt: null,
    },
  ],
  installments: [inst({ month: 0, year: 2027 }), inst({ month: 1, year: 2027 })],
  ...overrides,
})

/** Same purchase, as the form sends it back untouched. */
const input = (overrides: Partial<UpdatePurchaseInput> = {}): UpdatePurchaseInput => ({
  description: 'Notebook',
  category: 'Eletrônicos',
  purchaseDate: '2026-12-15',
  installmentsCount: 2,
  members: [{ id: 'm-1', name: 'Ana', amount: 20000, startInstallment: 1, endInstallment: 2 }],
  ...overrides,
})

const balance = (period: { month: number; year: number }, gross = 50000): InvoiceBalance => ({
  ...period,
  grossTotal: gross,
  paymentsTotal: 0,
  creditIn: 0,
  creditOut: 0,
  netTotal: gross,
})

type RepoOptions = {
  found?: PurchaseForEdit | null
  ownedCard?: PurchaseCard | null
  activeMembers?: string[]
  manualClosings?: ManualClosing[]
  totalUnpaid?: number
}

const makeRepo = ({
  found = purchase(),
  ownedCard = card,
  activeMembers,
  manualClosings = [],
  totalUnpaid = 0,
}: RepoOptions = {}) => {
  const repo = {
    findPurchaseForEdit: vi.fn().mockResolvedValue(found),
    findInvoiceBalance: vi.fn((_cardId: string, period: { month: number; year: number }) =>
      Promise.resolve(balance(period)),
    ),
    findCardByOwner: vi.fn().mockResolvedValue(ownedCard),
    findActiveMembers: vi.fn((ids: string[]) =>
      Promise.resolve((activeMembers ?? ids).map(id => ({ id }))),
    ),
    findManualClosings: vi.fn().mockResolvedValue(manualClosings),
    getTotalUnpaid: vi.fn().mockResolvedValue(totalUnpaid),
    getPaymentsTotalFromPeriod: vi.fn().mockResolvedValue(0),
    applyPurchaseEdit: vi.fn().mockResolvedValue(undefined),
  }
  return repo
}

const run = (repo: ReturnType<typeof makeRepo>, data: UpdatePurchaseInput) =>
  new UpdatePurchaseUseCase(repo as unknown as IPurchasesRepository, () => today).execute(
    'pm-1',
    'user-1',
    data,
  )

const applied = (repo: ReturnType<typeof makeRepo>): PurchaseEditChanges =>
  repo.applyPurchaseEdit.mock.calls[0][0]

describe('UpdatePurchaseUseCase', () => {
  it('throws not found for a purchase that is not the user’s (RF-23)', async () => {
    const repo = makeRepo({ found: null })

    await expect(run(repo, input())).rejects.toBeInstanceOf(PurchaseNotFoundError)
    expect(repo.findPurchaseForEdit).toHaveBeenCalledWith('pm-1', 'user-1')
    expect(repo.applyPurchaseEdit).not.toHaveBeenCalled()
  })

  describe('text only', () => {
    it('saves description and category even when the purchase is locked', async () => {
      const locked = purchase({
        installments: [inst({ month: 11, year: 2026 }), inst({ month: 0, year: 2027 })],
      })
      const repo = makeRepo({ found: locked })

      const result = await run(repo, input({ description: 'Notebook Dell', category: 'Trabalho' }))

      expect(result).toEqual({ purchaseId: 'p-1', financial: false, appliedToSubscription: false })
      expect(applied(repo)).toEqual({
        purchaseId: 'p-1',
        description: 'Notebook Dell',
        category: 'Trabalho',
      })
      // No lock, limit or invoice lookup for a text edit.
      expect(repo.findInvoiceBalance).not.toHaveBeenCalled()
      expect(repo.getTotalUnpaid).not.toHaveBeenCalled()
    })

    it('treats a reordered member list with the same split as text only', async () => {
      const shared = purchase({
        members: [
          { ...purchase().members[0], amount: 10000, installmentAmount: 5000 },
          {
            purchaseMemberId: 'pm-2',
            memberId: 'm-2',
            name: 'Bia',
            amount: 10000,
            installmentAmount: 5000,
            startInstallment: 1,
            endInstallment: 2,
            anticipatedAt: null,
          },
        ],
      })
      const repo = makeRepo({ found: shared })

      const result = await run(
        repo,
        input({
          members: [
            { id: 'm-2', name: 'Bia', amount: 10000 },
            { id: 'm-1', name: 'Ana', amount: 10000 },
          ],
        }),
      )

      expect(result.financial).toBe(false)
    })
  })

  describe('financial edit', () => {
    it('rebuilds the split in the invoice of the new date (RF-16)', async () => {
      const repo = makeRepo()

      const result = await run(
        repo,
        input({
          purchaseDate: '2027-01-05',
          installmentsCount: 3,
          members: [
            { id: 'm-1', name: 'Ana', amount: 30000 },
            { id: 'm-2', name: 'Bia', amount: 15000 },
          ],
        }),
      )

      expect(result).toEqual({ purchaseId: 'p-1', financial: true, appliedToSubscription: false })
      // 05/01 is after January's closing (03/01): first installment in February.
      expect(applied(repo).rebuild).toEqual({
        cardId: 'card-1',
        dueDay: 10,
        purchaseDate: '2027-01-05',
        installmentsCount: 3,
        firstInvoice: { month: 1, year: 2027 },
        members: [
          { id: 'm-1', name: 'Ana', amount: 30000 },
          { id: 'm-2', name: 'Bia', amount: 15000 },
        ],
      })
      expect(repo.findCardByOwner).toHaveBeenCalledWith('card-1', 'user-1')
    })

    it('accepts an ISO timestamp, keeping only its date part', async () => {
      const repo = makeRepo()

      await run(repo, input({ purchaseDate: '2027-01-05T03:00:00.000Z' }))

      expect(applied(repo).rebuild?.purchaseDate).toBe('2027-01-05')
    })

    it('blocks money changes when an installment invoice is closed, writing nothing', async () => {
      const repo = makeRepo({
        found: purchase({
          installments: [inst({ month: 11, year: 2026 }), inst({ month: 0, year: 2027 })],
        }),
      })

      const error = await run(repo, input({ installmentsCount: 3 })).catch(e => e)

      expect(error).toBeInstanceOf(PurchaseFinancialEditLockedError)
      expect(error.message).toBe('Fatura paga - só descrição e categoria podem ser alteradas')
      expect(repo.applyPurchaseEdit).not.toHaveBeenCalled()
    })

    it('blocks money changes on an anticipated purchase', async () => {
      const repo = makeRepo({
        found: purchase({ installments: [inst({ anticipatedAt: new Date(2026, 11, 1) })] }),
      })

      await expect(
        run(repo, input({ members: [{ id: 'm-1', name: 'Ana', amount: 25000 }] })),
      ).rejects.toThrow(
        'Compra com parcelas antecipadas - só descrição e categoria podem ser alteradas',
      )
      expect(repo.applyPurchaseEdit).not.toHaveBeenCalled()
    })

    it('rejects a new date whose invoice is already paid', async () => {
      const repo = makeRepo()

      // 20/11 belongs to the December invoice, due 10/12: paid on 17/12.
      await expect(run(repo, input({ purchaseDate: '2026-11-20' }))).rejects.toBeInstanceOf(
        PurchaseTargetInvoiceClosedError,
      )
      expect(repo.applyPurchaseEdit).not.toHaveBeenCalled()
    })

    it('rejects a new date whose invoice was closed manually', async () => {
      const repo = makeRepo({
        found: purchase({
          purchaseDate: '2027-01-05',
          installments: [inst({ month: 1, year: 2027 }), inst({ month: 2, year: 2027 })],
        }),
        manualClosings: [{ month: 0, year: 2027, closedAt: '2026-12-16' }],
      })

      // 14/12 still falls in January (closed manually on 16/12, already reached).
      await expect(run(repo, input({ purchaseDate: '2026-12-14' }))).rejects.toBeInstanceOf(
        PurchaseTargetInvoiceClosedError,
      )
    })

    it('rejects a member that was deleted', async () => {
      const repo = makeRepo({ activeMembers: ['m-1'] })

      await expect(
        run(
          repo,
          input({
            members: [
              { id: 'm-1', name: 'Ana', amount: 10000 },
              { id: 'm-9', name: 'Zé', amount: 10000 },
            ],
          }),
        ),
      ).rejects.toBeInstanceOf(InvalidPurchaseEditError)
      expect(repo.applyPurchaseEdit).not.toHaveBeenCalled()
    })

    it('discounts what the purchase already uses from the card limit', async () => {
      // 80000 used by the card, 20000 of it by this purchase: 40000 fits exactly.
      const repo = makeRepo({ totalUnpaid: 80000 })

      await run(repo, input({ members: [{ id: 'm-1', name: 'Ana', amount: 40000 }] }))

      expect(repo.applyPurchaseEdit).toHaveBeenCalledOnce()
    })

    it('rejects an edit over the card limit', async () => {
      const repo = makeRepo({ totalUnpaid: 80000 })

      await expect(
        run(repo, input({ members: [{ id: 'm-1', name: 'Ana', amount: 40001 }] })),
      ).rejects.toBeInstanceOf(InsufficientCardLimitError)
      expect(repo.applyPurchaseEdit).not.toHaveBeenCalled()
    })

    it('does not check the card limit for a loan', async () => {
      const loan = purchase({ kind: 'loan', purchaseDate: '2026-12-21', installmentsCount: 2 })
      const repo = makeRepo({ found: loan, totalUnpaid: 500000 })

      await run(
        repo,
        input({
          purchaseDate: '2027-01-21',
          members: [{ id: 'm-1', name: 'Ana', amount: 20000 }],
        }),
      )

      expect(repo.getTotalUnpaid).not.toHaveBeenCalled()
      // A loan installment belongs to the month of its own charge date.
      expect(applied(repo).rebuild?.firstInvoice).toEqual({ month: 0, year: 2027 })
    })

    it('throws not found when the card is no longer the user’s', async () => {
      const repo = makeRepo({ ownedCard: null })

      await expect(run(repo, input({ installmentsCount: 3 }))).rejects.toBeInstanceOf(
        PurchaseNotFoundError,
      )
    })
  })

  describe('shape rules', () => {
    it('applies the loan rules', async () => {
      const repo = makeRepo({ found: purchase({ kind: 'loan' }) })

      await expect(
        run(
          repo,
          input({
            members: [
              { id: 'm-1', name: 'Ana', amount: 10000 },
              { id: 'm-2', name: 'Bia', amount: 10000 },
            ],
          }),
        ),
      ).rejects.toBeInstanceOf(InvalidPurchaseEditError)
    })

    it('keeps a subscription charge in a single installment', async () => {
      const repo = makeRepo({
        found: purchase({ subscriptionId: 'sub-1', installmentsCount: 1 }),
      })

      await expect(run(repo, input({ installmentsCount: 2 }))).rejects.toThrow(
        'Assinatura recorrente não pode ser parcelada',
      )
    })
  })

  describe('subscription charge (RF-13, RF-14)', () => {
    const charge = purchase({
      description: 'Streaming',
      category: 'Assinatura',
      purchaseDate: '2026-12-20',
      installmentsCount: 1,
      subscriptionId: 'sub-1',
      subscriptionAmount: 3990,
      members: [
        {
          ...purchase().members[0],
          amount: 3990,
          installmentAmount: 3990,
          endInstallment: 1,
        },
      ],
      installments: [inst({ amount: 3990, month: 0, year: 2027 })],
    })
    const newAmount = (applyToSubscription?: boolean) =>
      input({
        description: 'Streaming',
        category: 'Assinatura',
        purchaseDate: '2026-12-20',
        installmentsCount: 1,
        members: [{ id: 'm-1', name: 'Ana', amount: 4590 }],
        applyToSubscription,
      })

    it('updates the subscription amount when asked', async () => {
      const repo = makeRepo({ found: charge })

      const result = await run(repo, newAmount(true))

      expect(result).toEqual({ purchaseId: 'p-1', financial: true, appliedToSubscription: true })
      expect(applied(repo).subscription).toEqual({ id: 'sub-1', amount: 4590 })
    })

    // A charge caught up after its date's invoice closed lives in the first open invoice:
    // adjusting its amount keeps it there instead of failing on the closed invoice.
    it('keeps a caught-up charge in its current invoice when the date does not change', async () => {
      const caughtUp = purchase({
        ...charge,
        purchaseDate: '2026-10-05', // its own invoice (November) is long paid
        firstInvoice: { month: 0, year: 2027 },
      })
      const repo = makeRepo({ found: caughtUp })

      await run(repo, { ...newAmount(), purchaseDate: '2026-10-05' })

      expect(applied(repo).rebuild).toMatchObject({
        purchaseDate: '2026-10-05',
        firstInvoice: { month: 0, year: 2027 },
      })
    })

    it('still moves a caught-up charge by its date when the date changes', async () => {
      const caughtUp = purchase({
        ...charge,
        purchaseDate: '2026-10-05',
        firstInvoice: { month: 0, year: 2027 },
      })
      const repo = makeRepo({ found: caughtUp })

      await expect(
        run(repo, { ...newAmount(), purchaseDate: '2026-10-06' }),
      ).rejects.toBeInstanceOf(PurchaseTargetInvoiceClosedError)
    })

    // RF-24 regression: the edit used to swap Ana for Bia on a subscription charge.
    it('refuses to swap the member of the charge, writing nothing', async () => {
      const repo = makeRepo({ found: charge })
      const swapped = { ...newAmount(), members: [{ id: 'm-2', name: 'Bia', amount: 4590 }] }

      await expect(run(repo, swapped)).rejects.toThrow(
        'O membro de uma cobrança de assinatura não pode ser trocado',
      )
      expect(repo.applyPurchaseEdit).not.toHaveBeenCalled()
    })

    it('changes only this charge by default', async () => {
      const repo = makeRepo({ found: charge })

      const result = await run(repo, newAmount())

      expect(result.appliedToSubscription).toBe(false)
      expect(applied(repo).subscription).toBeUndefined()
    })

    it('ignores the flag on a purchase without a subscription', async () => {
      const repo = makeRepo()

      const result = await run(repo, input({ applyToSubscription: true }))

      expect(result.appliedToSubscription).toBe(false)
      expect(applied(repo).subscription).toBeUndefined()
    })

    it('ignores the flag when the subscription is inactive', async () => {
      const repo = makeRepo({ found: { ...charge, subscriptionAmount: null } })

      const result = await run(repo, newAmount(true))

      expect(result.appliedToSubscription).toBe(false)
      expect(applied(repo).subscription).toBeUndefined()
    })
  })
})
