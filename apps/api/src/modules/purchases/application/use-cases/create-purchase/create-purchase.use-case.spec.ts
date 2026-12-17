import { describe, expect, it, vi } from 'vitest'

import type { IPurchasesRepository } from '@/modules/purchases/domain/repositories/purchases.repository.interface'
import {
  type CreatePurchaseInput,
  createPurchaseDto,
} from '@/modules/purchases/http/dto/purchases.dto'

import { CreatePurchaseUseCase } from './create-purchase.use-case'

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

const CARD_ID = '0190f3a0-0000-7000-8000-000000000001'
const MEMBER_ID = '0190f3a0-0000-7000-8000-000000000002'
const OTHER_MEMBER_ID = '0190f3a0-0000-7000-8000-000000000003'

// Small limit (R$ 1.000,00) so any R$ 5.724,30 loan would exceed it.
const card = { id: CARD_ID, limit: 100000, dueDay: 10, closingOffsetDays: 7 }

const buildInput = (overrides: Record<string, unknown> = {}) =>
  createPurchaseDto.parse({
    cardId: CARD_ID,
    members: [{ id: MEMBER_ID, name: 'Dono', amount: 57243 * 10 }],
    category: 'Empréstimo',
    description: 'Empréstimo pessoal Nubank',
    installmentsCount: 10,
    purchaseDate: '2026-12-21',
    kind: 'loan',
    ...overrides,
  })

const makeActiveRepo = (overrides: Partial<IPurchasesRepository> = {}) =>
  makeRepo({
    findCardByOwner: vi.fn().mockResolvedValue(card),
    findActiveMembers: vi.fn().mockResolvedValue([{ id: MEMBER_ID }]),
    createPurchase: vi.fn().mockResolvedValue({ purchaseId: 'p-1' }),
    ...overrides,
  })

describe('CreatePurchaseUseCase', () => {
  it('creates a loan above the card limit without checking unpaid total', async () => {
    const repo = makeActiveRepo({ getTotalUnpaid: vi.fn().mockResolvedValue(90000) })
    const useCase = new CreatePurchaseUseCase(repo)

    await useCase.execute('user-1', buildInput())

    expect(repo.getTotalUnpaid).not.toHaveBeenCalled()
    expect(repo.createPurchase).toHaveBeenCalledOnce()
  })

  it('still blocks a regular purchase above the card limit', async () => {
    const repo = makeActiveRepo({ getTotalUnpaid: vi.fn().mockResolvedValue(90000) })
    const useCase = new CreatePurchaseUseCase(repo)

    const purchase = buildInput({
      kind: 'purchase',
      members: [{ id: MEMBER_ID, name: 'Dono', amount: 20000 }],
    })

    await expect(useCase.execute('user-1', purchase)).rejects.toThrow(/Limite insuficiente/)
    expect(repo.createPurchase).not.toHaveBeenCalled()
  })

  it('starts the loan in the month of its first charge date (21/12/2026 → Dec/2026), ignoring card closing', async () => {
    const repo = makeActiveRepo()
    const useCase = new CreatePurchaseUseCase(repo)

    await useCase.execute('user-1', buildInput())

    // Card closes on 03/12 (dueDay 10, offset 7): a *purchase* on 21/12 would go to Jan/2027,
    // but a loan installment charged on 21/12 belongs to December/2026.
    const [, , invoiceMonth, invoiceYear] = vi.mocked(repo.createPurchase).mock.calls[0]
    expect(invoiceMonth).toBe(11)
    expect(invoiceYear).toBe(2026)
  })

  it('keeps card competence for a regular purchase on the same date', async () => {
    const repo = makeActiveRepo()
    const useCase = new CreatePurchaseUseCase(repo)

    await useCase.execute(
      'user-1',
      buildInput({ kind: 'purchase', members: [{ id: MEMBER_ID, name: 'Dono', amount: 1000 }] }),
    )

    const [, , invoiceMonth, invoiceYear] = vi.mocked(repo.createPurchase).mock.calls[0]
    expect(invoiceMonth).toBe(0)
    expect(invoiceYear).toBe(2027)
  })

  it('accepts a purchase that only fits thanks to limit freed by partial payments', async () => {
    // limit 1.000,00; 950,00 used; 100,00 paid in advance → 150,00 available
    const repo = makeActiveRepo({
      getTotalUnpaid: vi.fn().mockResolvedValue(95000),
      getPaymentsTotalFromPeriod: vi.fn().mockResolvedValue(10000),
    })
    await new CreatePurchaseUseCase(repo).execute(
      'user-1',
      buildInput({
        kind: 'purchase',
        installmentsCount: 1,
        members: [{ id: MEMBER_ID, name: 'Dono', amount: 15000 }],
      }),
    )
    expect(repo.createPurchase).toHaveBeenCalled()

    await expect(
      new CreatePurchaseUseCase(repo).execute(
        'user-1',
        buildInput({
          kind: 'purchase',
          installmentsCount: 1,
          members: [{ id: MEMBER_ID, name: 'Dono', amount: 15001 }],
        }),
      ),
    ).rejects.toThrow(/Limite insuficiente/)
  })

  describe('manual invoice closing', () => {
    // December/2026 closes naturally on 03/12 (dueDay 10, offset 7); closed manually on 28/11.
    const decClosedOn28Nov = [{ month: 11, year: 2026, closedAt: '2026-11-28' }]
    const smallPurchase = (purchaseDate: string) =>
      buildInput({
        kind: 'purchase',
        purchaseDate,
        members: [{ id: MEMBER_ID, name: 'Dono', amount: 1000 }],
        installmentsCount: 1,
      })

    it('sends a purchase dated inside the manual window to the next invoice', async () => {
      const repo = makeActiveRepo({
        getTotalUnpaid: vi.fn().mockResolvedValue(0),
        findManualClosings: vi.fn().mockResolvedValue(decClosedOn28Nov),
      })

      await new CreatePurchaseUseCase(repo).execute('user-1', smallPurchase('2026-12-01'))

      expect(repo.findManualClosings).toHaveBeenCalledWith(CARD_ID)
      const [, , invoiceMonth, invoiceYear] = vi.mocked(repo.createPurchase).mock.calls[0]
      expect([invoiceMonth, invoiceYear]).toEqual([0, 2027])
    })

    it('keeps a purchase dated before the manual closing in the closed invoice', async () => {
      const repo = makeActiveRepo({
        getTotalUnpaid: vi.fn().mockResolvedValue(0),
        findManualClosings: vi.fn().mockResolvedValue(decClosedOn28Nov),
      })

      await new CreatePurchaseUseCase(repo).execute('user-1', smallPurchase('2026-11-27'))

      const [, , invoiceMonth, invoiceYear] = vi.mocked(repo.createPurchase).mock.calls[0]
      expect([invoiceMonth, invoiceYear]).toEqual([11, 2026])
    })

    it('does not move loans, which follow their charge date', async () => {
      const repo = makeActiveRepo({
        findManualClosings: vi.fn().mockResolvedValue(decClosedOn28Nov),
      })

      await new CreatePurchaseUseCase(repo).execute(
        'user-1',
        buildInput({ purchaseDate: '2026-12-01' }),
      )

      expect(repo.findManualClosings).not.toHaveBeenCalled()
      const [, , invoiceMonth, invoiceYear] = vi.mocked(repo.createPurchase).mock.calls[0]
      expect([invoiceMonth, invoiceYear]).toEqual([11, 2026])
    })
  })
})

describe('createPurchaseDto (loan rules)', () => {
  const base = {
    cardId: CARD_ID,
    members: [{ id: MEMBER_ID, name: 'Dono', amount: 572430 }],
    category: 'Empréstimo',
    description: 'Empréstimo',
    installmentsCount: 10,
    purchaseDate: '2026-12-21',
  }

  it('defaults kind to purchase when omitted', () => {
    const parsed: CreatePurchaseInput = createPurchaseDto.parse(base)
    expect(parsed.kind).toBe('purchase')
  })

  it('accepts a valid loan', () => {
    expect(createPurchaseDto.safeParse({ ...base, kind: 'loan' }).success).toBe(true)
  })

  it('rejects a recurring loan', () => {
    const r = createPurchaseDto.safeParse({
      ...base,
      kind: 'loan',
      isRecurring: true,
      billingDay: 21,
    })
    expect(r.success).toBe(false)
  })

  it('rejects a loan shared between members', () => {
    const r = createPurchaseDto.safeParse({
      ...base,
      kind: 'loan',
      members: [
        { id: MEMBER_ID, name: 'A', amount: 286215 },
        { id: OTHER_MEMBER_ID, name: 'B', amount: 286215 },
      ],
    })
    expect(r.success).toBe(false)
  })

  it('rejects a loan whose total is not a multiple of the installments count', () => {
    const r = createPurchaseDto.safeParse({
      ...base,
      kind: 'loan',
      members: [{ id: MEMBER_ID, name: 'Dono', amount: 572431 }],
    })
    expect(r.success).toBe(false)
  })

  it('rejects a loan with a per-member installment range', () => {
    const r = createPurchaseDto.safeParse({
      ...base,
      kind: 'loan',
      members: [{ id: MEMBER_ID, name: 'Dono', amount: 572430, startInstallment: 2 }],
    })
    expect(r.success).toBe(false)
  })
})

describe('createPurchaseDto (recurring rules)', () => {
  const base = {
    cardId: CARD_ID,
    members: [{ id: MEMBER_ID, name: 'Dono', amount: 3990 }],
    category: 'Assinatura',
    description: 'Streaming',
    purchaseDate: '2026-12-05',
    isRecurring: true,
    billingDay: 5,
  }

  it('accepts a single-installment recurring purchase', () => {
    expect(createPurchaseDto.safeParse({ ...base, installmentsCount: 1 }).success).toBe(true)
  })

  it('rejects a purchase without members', () => {
    const r = createPurchaseDto.safeParse({ ...base, members: [], installmentsCount: 1 })
    expect(r.success).toBe(false)
    expect(r.error?.issues[0]).toMatchObject({ message: 'Selecione ao menos um membro' })
  })

  it('rejects a recurring purchase split into installments', () => {
    const r = createPurchaseDto.safeParse({ ...base, installmentsCount: 3 })
    expect(r.success).toBe(false)
    expect(r.error?.issues[0]).toMatchObject({
      path: ['installmentsCount'],
      message: 'Assinatura recorrente não pode ser parcelada',
    })
  })
})
