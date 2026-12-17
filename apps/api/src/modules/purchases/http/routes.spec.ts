import fastify from 'fastify'
import {
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from 'fastify-type-provider-zod'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { authMiddleware } from '@/middleware/auth'
import {
  InsufficientCardLimitError,
  InvalidPurchaseEditError,
  PurchaseFinancialEditLockedError,
  PurchaseNotFoundError,
  PurchaseTargetInvoiceClosedError,
  SubscriptionChargeDeleteBlockedError,
} from '@/modules/purchases/domain/errors/purchases.errors'
import { DeletePurchaseMemberController } from '@/modules/purchases/http/controllers/delete-purchase-member.controller'
import { DeletePurchaseController } from '@/modules/purchases/http/controllers/delete-purchase.controller'
import { GetPurchaseEditContextController } from '@/modules/purchases/http/controllers/get-purchase-edit-context.controller'
import { UpdatePurchaseController } from '@/modules/purchases/http/controllers/update-purchase.controller'
import { purchasesRoutes } from '@/modules/purchases/http/routes'

// Body validation runs before the auth preHandler; mock it (hoisted above the
// imports) so the module graph does not pull better-auth / env.
vi.mock('@/middleware/auth', () => ({ authMiddleware: vi.fn() }))

const PM_ID = '01a21d01-aede-7efe-a5c8-909ca4f12cd1'

describe('PATCH /api/purchases/:pmId/anticipate — body validation messages', () => {
  const anticipate = { handle: vi.fn() }
  const app = fastify().withTypeProvider<ZodTypeProvider>()

  beforeAll(async () => {
    app.setValidatorCompiler(validatorCompiler)
    app.setSerializerCompiler(serializerCompiler)
    await app.register(
      purchasesRoutes({
        createPurchase: { handle: vi.fn() },
        deletePurchase: { handle: vi.fn() },
        deletePurchaseMember: { handle: vi.fn() },
        anticipatePurchase: anticipate,
        revertAnticipation: { handle: vi.fn() },
      } as never),
    )
    await app.ready()
  })

  afterAll(() => app.close())

  const patch = (payload: unknown) =>
    app.inject({
      method: 'PATCH',
      url: `/api/purchases/${PM_ID}/anticipate`,
      payload: payload as object,
    })

  it('returns a clear PT-BR message (no "body/" prefix) for paidAmount ≤ 0', async () => {
    const res = await patch({ anticipateCount: 2, paidAmount: -5 })

    expect(res.statusCode).toBe(400)
    expect(res.json()).toEqual({ message: 'Valor pago deve ser maior que zero' })
    expect(anticipate.handle).not.toHaveBeenCalled()
  })

  it('returns a PT-BR message for a non-integer paidAmount', async () => {
    const res = await patch({ anticipateCount: 2, paidAmount: 10.5 })

    expect(res.statusCode).toBe(400)
    expect(res.json().message).toBe('Valor pago deve estar em centavos (número inteiro)')
  })

  it('returns a PT-BR message for anticipateCount < 1', async () => {
    const res = await patch({ anticipateCount: 0 })

    expect(res.statusCode).toBe(400)
    expect(res.json().message).toBe('Antecipe ao menos 1 parcela')
  })
})

describe('DELETE /api/purchases - subscription charge (RF-24)', () => {
  const MEMBER_ID = '01a21d01-aede-7efe-a5c8-909ca4f12cd2'
  const deletePurchase = { execute: vi.fn() }
  const deletePurchaseMember = { execute: vi.fn() }
  const app = fastify().withTypeProvider<ZodTypeProvider>()

  beforeAll(async () => {
    vi.mocked(authMiddleware).mockImplementation(async req => {
      req.user = { id: 'user-1' } as never
    })
    app.setValidatorCompiler(validatorCompiler)
    app.setSerializerCompiler(serializerCompiler)
    await app.register(
      purchasesRoutes({
        createPurchase: { handle: vi.fn() },
        deletePurchase: new DeletePurchaseController(deletePurchase as never),
        deletePurchaseMember: new DeletePurchaseMemberController(deletePurchaseMember as never),
        anticipatePurchase: { handle: vi.fn() },
        revertAnticipation: { handle: vi.fn() },
      } as never),
    )
    await app.ready()
  })

  afterAll(async () => {
    await app.close()
    vi.mocked(authMiddleware).mockReset()
  })

  const blocked = {
    message:
      'Cobrança de assinatura não pode ser excluída - desative a assinatura em Configurações para parar de cobrar',
  }

  it('returns 409 when deleting a subscription charge', async () => {
    deletePurchase.execute.mockRejectedValueOnce(new SubscriptionChargeDeleteBlockedError())

    const res = await app.inject({ method: 'DELETE', url: `/api/purchases/${PM_ID}` })

    expect(res.statusCode).toBe(409)
    expect(res.json()).toEqual(blocked)
  })

  it('returns 409 when removing a member from a subscription charge', async () => {
    deletePurchaseMember.execute.mockRejectedValueOnce(new SubscriptionChargeDeleteBlockedError())

    const res = await app.inject({
      method: 'DELETE',
      url: `/api/purchases/${PM_ID}/members/${MEMBER_ID}`,
    })

    expect(res.statusCode).toBe(409)
    expect(res.json()).toEqual(blocked)
  })

  it('still deletes a regular purchase', async () => {
    deletePurchase.execute.mockResolvedValueOnce(undefined)

    const res = await app.inject({ method: 'DELETE', url: `/api/purchases/${PM_ID}` })

    expect(res.statusCode).toBe(200)
    expect(deletePurchase.execute).toHaveBeenLastCalledWith(PM_ID, 'user-1')
  })

  it('still removes a member from a regular purchase', async () => {
    deletePurchaseMember.execute.mockResolvedValueOnce(undefined)

    const res = await app.inject({
      method: 'DELETE',
      url: `/api/purchases/${PM_ID}/members/${MEMBER_ID}`,
    })

    expect(res.statusCode).toBe(200)
    expect(deletePurchaseMember.execute).toHaveBeenLastCalledWith(PM_ID, MEMBER_ID, 'user-1')
  })
})

describe('GET /api/purchases/:pmId/edit-context', () => {
  const execute = vi.fn()
  const app = fastify().withTypeProvider<ZodTypeProvider>()

  const context = {
    purchaseId: 'p-1',
    cardId: 'card-1',
    description: 'Streaming',
    category: 'Assinatura',
    purchaseDate: '2026-12-05',
    installmentsCount: 1,
    kind: 'purchase',
    subscriptionId: 'sub-1',
    subscriptionAmount: 3990,
    members: [
      {
        memberId: 'm-1',
        name: 'Ana',
        amount: 3990,
        installmentAmount: 3990,
        startInstallment: 1,
        endInstallment: 1,
      },
    ],
    lock: { financialLocked: true, reason: 'invoice_closed' },
  }

  beforeAll(async () => {
    vi.mocked(authMiddleware).mockImplementation(async req => {
      req.user = { id: 'user-1' } as never
    })
    app.setValidatorCompiler(validatorCompiler)
    app.setSerializerCompiler(serializerCompiler)
    await app.register(
      purchasesRoutes({
        createPurchase: { handle: vi.fn() },
        deletePurchase: { handle: vi.fn() },
        deletePurchaseMember: { handle: vi.fn() },
        anticipatePurchase: { handle: vi.fn() },
        revertAnticipation: { handle: vi.fn() },
        getPurchaseEditContext: new GetPurchaseEditContextController({ execute } as never),
      } as never),
    )
    await app.ready()
  })

  afterAll(async () => {
    await app.close()
    vi.mocked(authMiddleware).mockReset()
  })

  const get = () => app.inject({ method: 'GET', url: `/api/purchases/${PM_ID}/edit-context` })

  it('returns the edit context of the user’s purchase', async () => {
    execute.mockResolvedValueOnce(context)

    const res = await get()

    expect(res.statusCode).toBe(200)
    expect(res.json()).toEqual(context)
    expect(execute).toHaveBeenLastCalledWith(PM_ID, 'user-1')
  })

  it('returns 404 for a purchase that is not the user’s', async () => {
    execute.mockRejectedValueOnce(new PurchaseNotFoundError())

    const res = await get()

    expect(res.statusCode).toBe(404)
    expect(res.json()).toEqual({ message: 'Compra não encontrada!' })
  })
})

describe('PATCH /api/purchases/:pmId', () => {
  const execute = vi.fn()
  const app = fastify().withTypeProvider<ZodTypeProvider>()

  const body = {
    description: 'Notebook',
    category: 'Eletrônicos',
    purchaseDate: '2026-12-15',
    installmentsCount: 2,
    members: [{ id: '01a21d01-aede-7efe-a5c8-909ca4f12cd2', name: 'Ana', amount: 20000 }],
  }

  beforeAll(async () => {
    vi.mocked(authMiddleware).mockImplementation(async req => {
      req.user = { id: 'user-1' } as never
    })
    app.setValidatorCompiler(validatorCompiler)
    app.setSerializerCompiler(serializerCompiler)
    await app.register(
      purchasesRoutes({
        createPurchase: { handle: vi.fn() },
        deletePurchase: { handle: vi.fn() },
        deletePurchaseMember: { handle: vi.fn() },
        anticipatePurchase: { handle: vi.fn() },
        revertAnticipation: { handle: vi.fn() },
        getPurchaseEditContext: { handle: vi.fn() },
        updatePurchase: new UpdatePurchaseController({ execute } as never),
      } as never),
    )
    await app.ready()
  })

  afterAll(async () => {
    await app.close()
    vi.mocked(authMiddleware).mockReset()
  })

  const patch = (payload: unknown) =>
    app.inject({ method: 'PATCH', url: `/api/purchases/${PM_ID}`, payload: payload as object })

  it('updates the purchase, defaulting applyToSubscription to false', async () => {
    execute.mockResolvedValueOnce({
      purchaseId: 'p-1',
      financial: true,
      appliedToSubscription: false,
    })

    const res = await patch(body)

    expect(res.statusCode).toBe(200)
    expect(res.json()).toEqual({
      purchaseId: 'p-1',
      financial: true,
      appliedToSubscription: false,
      message: 'Despesa atualizada com sucesso!',
    })
    expect(execute).toHaveBeenLastCalledWith(PM_ID, 'user-1', {
      ...body,
      applyToSubscription: false,
    })
  })

  it('returns 400 with a PT-BR message for a purchase without members (RF-19)', async () => {
    execute.mockClear()

    const res = await patch({ ...body, members: [] })

    expect(res.statusCode).toBe(400)
    expect(res.json()).toEqual({ message: 'Selecione ao menos um membro' })
    expect(execute).not.toHaveBeenCalled()
  })

  // BUG-02 regression: the message used to be zod's default "Too small: expected number to be >0".
  it('returns 400 with a PT-BR message for a zero amount (RF-19, RF-21)', async () => {
    const res = await patch({ ...body, members: [{ ...body.members[0], amount: 0 }] })

    expect(res.statusCode).toBe(400)
    expect(res.json()).toEqual({ message: 'Informe um valor maior que zero' })
  })

  it('returns 400 with a PT-BR message for an invalid installment range', async () => {
    const res = await patch({
      ...body,
      members: [{ ...body.members[0], startInstallment: 0 }],
    })

    expect(res.statusCode).toBe(400)
    expect(res.json()).toEqual({ message: 'A parcela inicial deve ser ao menos 1' })
  })

  it.each(['2026-02-31', '2026-12-15T03:00:00.000Z', '15/12/2026'])(
    'returns 400 for an invalid purchase date (%s)',
    async purchaseDate => {
      const res = await patch({ ...body, purchaseDate })

      expect(res.statusCode).toBe(400)
      expect(res.json()).toEqual({ message: 'Data da compra inválida' })
    },
  )

  it('returns 400 for an empty description', async () => {
    const res = await patch({ ...body, description: '  ' })

    expect(res.statusCode).toBe(400)
    expect(res.json()).toEqual({ message: 'Informe a descrição' })
  })

  it.each([
    ['not the user’s purchase', new PurchaseNotFoundError(), 404],
    [
      'financial lock',
      new PurchaseFinancialEditLockedError(
        'Fatura paga - só descrição e categoria podem ser alteradas',
      ),
      409,
    ],
    ['closed target invoice', new PurchaseTargetInvoiceClosedError(), 409],
    [
      'invalid shape',
      new InvalidPurchaseEditError('Assinatura recorrente não pode ser parcelada'),
      400,
    ],
    ['card limit', new InsufficientCardLimitError(1000, 20000), 400],
  ])('maps %s to %i', async (_case, error, status) => {
    execute.mockRejectedValueOnce(error)

    const res = await patch(body)

    expect(res.statusCode).toBe(status)
    expect(res.json()).toEqual({ message: error.message })
  })

  it('hides unexpected errors behind a generic 500', async () => {
    execute.mockRejectedValueOnce(new Error('connection refused'))

    const res = await patch(body)

    expect(res.statusCode).toBe(500)
    expect(res.json()).toEqual({ message: 'Erro ao atualizar a despesa' })
  })
})
