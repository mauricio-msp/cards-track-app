import fastify from 'fastify'
import {
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from 'fastify-type-provider-zod'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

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
