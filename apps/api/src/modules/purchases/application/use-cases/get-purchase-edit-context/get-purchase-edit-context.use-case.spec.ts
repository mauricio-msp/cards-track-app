import { describe, expect, it, vi } from 'vitest'

import { PurchaseNotFoundError } from '@/modules/purchases/domain/errors/purchases.errors'
import type {
  IPurchasesRepository,
  PurchaseForEdit,
} from '@/modules/purchases/domain/repositories/purchases.repository.interface'
import type { InvoiceBalance } from '@/utils/invoice-credit'

import { GetPurchaseEditContextUseCase } from './get-purchase-edit-context.use-case'

// Card due on the 10th, closing 7 days before. On 17/12/2026 the December invoice is
// past due (paid) and January (closes 03/01) is the open one.
const today = new Date(2026, 11, 17, 10)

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

const balance = (overrides: Partial<InvoiceBalance> = {}): InvoiceBalance => ({
  month: 0,
  year: 2027,
  grossTotal: 50000,
  paymentsTotal: 0,
  creditIn: 0,
  creditOut: 0,
  netTotal: 50000,
  ...overrides,
})

const makeRepo = (
  found: PurchaseForEdit | null,
  balanceOf: (period: { month: number; year: number }) => InvoiceBalance = p => balance(p),
) =>
  ({
    findPurchaseForEdit: vi.fn().mockResolvedValue(found),
    findInvoiceBalance: vi.fn((_cardId: string, period: { month: number; year: number }) =>
      Promise.resolve(balanceOf(period)),
    ),
  }) as unknown as IPurchasesRepository

const run = (repo: IPurchasesRepository) =>
  new GetPurchaseEditContextUseCase(repo, () => today).execute('pm-1', 'user-1')

describe('GetPurchaseEditContextUseCase', () => {
  it('returns the full purchase with member ranges and an unlocked state', async () => {
    const result = await run(makeRepo(purchase()))

    expect(result).toEqual({
      purchaseId: 'p-1',
      cardId: 'card-1',
      description: 'Notebook',
      category: 'Eletrônicos',
      purchaseDate: '2026-12-15',
      installmentsCount: 2,
      kind: 'purchase',
      subscriptionId: null,
      subscriptionAmount: null,
      members: [
        {
          memberId: 'm-1',
          name: 'Ana',
          amount: 20000,
          installmentAmount: 10000,
          startInstallment: 1,
          endInstallment: 2,
        },
      ],
      lock: { financialLocked: false, reason: null },
    })
  })

  it('reports the current subscription amount of a subscription charge', async () => {
    const result = await run(
      makeRepo(purchase({ subscriptionId: 'sub-1', subscriptionAmount: 4590 })),
    )
    expect(result).toMatchObject({ subscriptionId: 'sub-1', subscriptionAmount: 4590 })
  })

  it('locks when an installment sits in an invoice past its due date', async () => {
    const result = await run(
      makeRepo(purchase({ installments: [inst({ month: 11, year: 2026 }), inst()] })),
    )
    expect(result.lock).toEqual({ financialLocked: true, reason: 'invoice_paid' })
  })

  it('locks when the invoice reached its regular closing date (before the due date)', async () => {
    // 05/01/2027: January closed on 03/01 and is due on 10/01
    const result = await new GetPurchaseEditContextUseCase(
      makeRepo(purchase({ installments: [inst()] })),
      () => new Date(2027, 0, 5),
    ).execute('pm-1', 'user-1')
    expect(result.lock).toEqual({ financialLocked: true, reason: 'invoice_closed' })
  })

  it('locks when the invoice was closed manually', async () => {
    const result = await run(
      makeRepo(purchase({ installments: [inst({ invoiceClosedAt: '2026-12-15' })] })),
    )
    expect(result.lock).toEqual({ financialLocked: true, reason: 'invoice_closed' })
  })

  it('locks when payments (plus rolled-over credit) settle the invoice', async () => {
    const repo = makeRepo(purchase({ installments: [inst()] }), p =>
      balance({ ...p, grossTotal: 50000, paymentsTotal: 30000, creditIn: 20000 }),
    )
    expect((await run(repo)).lock.reason).toBe('invoice_paid')
  })

  it('locks when a member split was anticipated', async () => {
    const base = purchase()
    const result = await run(
      makeRepo(
        purchase({ members: [{ ...base.members[0], anticipatedAt: new Date(2026, 11, 1) }] }),
      ),
    )
    expect(result.lock).toEqual({ financialLocked: true, reason: 'anticipated' })
  })

  it('skips invoice lookups once an anticipation already decides the lock', async () => {
    const repo = makeRepo(
      purchase({ installments: [inst({ anticipatedAt: new Date(2026, 11, 1) }), inst()] }),
    )
    expect((await run(repo)).lock.reason).toBe('anticipated')
    expect(repo.findInvoiceBalance).not.toHaveBeenCalled()
  })

  it('loads each invoice balance once', async () => {
    const repo = makeRepo(
      purchase({ installments: [inst(), inst(), inst({ month: 1, year: 2027 })] }),
    )
    await run(repo)
    expect(repo.findInvoiceBalance).toHaveBeenCalledTimes(2)
  })

  it('throws when the purchase is not the user’s', async () => {
    await expect(run(makeRepo(null))).rejects.toBeInstanceOf(PurchaseNotFoundError)
  })
})
