import fastify from 'fastify'
import {
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from 'fastify-type-provider-zod'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { authMiddleware } from '@/middleware/auth'
import { SyncSubscriptionChargesController } from '@/modules/subscriptions/http/controllers/sync-subscription-charges.controller'
import { subscriptionsRoutes } from '@/modules/subscriptions/http/routes'

// Mocked (hoisted above the imports) so the module graph does not pull better-auth / env.
vi.mock('@/middleware/auth', () => ({ authMiddleware: vi.fn() }))

describe('POST /api/subscriptions/sync', () => {
  const execute = vi.fn()
  const app = fastify().withTypeProvider<ZodTypeProvider>()

  beforeAll(async () => {
    app.setValidatorCompiler(validatorCompiler)
    app.setSerializerCompiler(serializerCompiler)
    await app.register(
      subscriptionsRoutes({
        createSubscription: { handle: vi.fn() },
        getSubscriptions: { handle: vi.fn() },
        updateSubscription: { handle: vi.fn() },
        deactivateSubscription: { handle: vi.fn() },
        syncSubscriptionCharges: new SyncSubscriptionChargesController({ execute } as never),
      } as never),
    )
    await app.ready()
  })

  afterAll(() => app.close())

  beforeEach(() => {
    execute.mockReset()
    vi.mocked(authMiddleware).mockReset()
    vi.mocked(authMiddleware).mockImplementation(async req => {
      req.user = { id: 'user-1' } as never
    })
  })

  const sync = () => app.inject({ method: 'POST', url: '/api/subscriptions/sync' })

  it('syncs the authenticated user and returns the counters', async () => {
    execute.mockResolvedValue({ created: 2, failed: 1, failures: [{ subscriptionId: 's' }] })

    const res = await sync()

    expect(res.statusCode).toBe(200)
    expect(res.json()).toEqual({ created: 2, failed: 1 })
    expect(execute).toHaveBeenCalledWith({ userId: 'user-1' })
  })

  it('is rejected without a session', async () => {
    vi.mocked(authMiddleware).mockImplementation(async (_req, reply) => {
      await reply.status(401).send({ message: 'Não autorizado. Entre novamente.' })
    })

    const res = await sync()

    expect(res.statusCode).toBe(401)
    expect(execute).not.toHaveBeenCalled()
  })

  it('returns 500 when the sync itself fails', async () => {
    execute.mockRejectedValue(new Error('db down'))

    const res = await sync()

    expect(res.statusCode).toBe(500)
    expect(res.json()).toEqual({ message: 'Falha ao gerar cobranças de assinaturas' })
  })
})
