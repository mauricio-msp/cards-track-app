import fastify from 'fastify'
import {
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from 'fastify-type-provider-zod'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { IncomeController } from '@/modules/income/http/controllers/income.controller'
import { incomeRoutes } from '@/modules/income/http/routes'

// Validation runs before the auth preHandler; mock it so better-auth / env are not loaded.
vi.mock('@/middleware/auth', () => ({
  authMiddleware: vi.fn(async (req: { user?: unknown }) => {
    req.user = { id: 'user-1' }
  }),
}))

describe('income routes — validation', () => {
  const records = {
    createExtras: vi.fn().mockResolvedValue({ ids: ['e1', 'e2'] }),
    upsertSalary: vi.fn().mockResolvedValue({ id: 's1' }),
    updateDeduction: vi.fn(),
  }
  const controller = new IncomeController({
    getIncome: { execute: vi.fn() },
    updateSettings: { execute: vi.fn() },
    records,
    getProjection: { execute: vi.fn() },
  } as unknown as ConstructorParameters<typeof IncomeController>[0])
  const app = fastify().withTypeProvider<ZodTypeProvider>()

  beforeAll(async () => {
    app.setValidatorCompiler(validatorCompiler)
    app.setSerializerCompiler(serializerCompiler)
    await app.register(incomeRoutes(controller))
    await app.ready()
  })

  afterAll(() => app.close())

  const validExtra = {
    kind: 'thirteenth',
    entries: [
      { month: 10, year: 2027, amount: 385663 },
      { month: 11, year: 2027, amount: 200521 },
    ],
  }

  it('creates a valid extra income', async () => {
    const res = await app.inject({ method: 'POST', url: '/api/income/extras', payload: validExtra })
    expect(res.statusCode).toBe(201)
    expect(res.json()).toEqual({ ids: ['e1', 'e2'] })
  })

  it.each([
    [{ kind: 'lottery' }, 'Tipo de renda extra inválido'],
    [{ entries: [{ month: 12, year: 2027, amount: 1 }] }, 'Mês inválido'],
    [{ entries: [{ month: 1, year: 2027, amount: 0 }] }, 'Valor deve ser maior que zero'],
    [{ entries: [] }, 'Informe ao menos um lançamento'],
  ])('rejects extra %o with a PT-BR message', async (override, message) => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/income/extras',
      payload: { ...validExtra, ...override },
    })
    expect(res.statusCode).toBe(400)
    expect(res.json()).toMatchObject({ message })
  })

  it('upserts a salary', async () => {
    const res = await app.inject({
      method: 'PUT',
      url: '/api/income/salaries',
      payload: { grossAmount: 771326, effectiveMonth: 0, effectiveYear: 2026 },
    })
    expect(res.statusCode).toBe(200)
    expect(records.upsertSalary).toHaveBeenCalledWith('user-1', {
      grossAmount: 771326,
      effectiveMonth: 0,
      effectiveYear: 2026,
    })
  })

  it('rejects an empty deduction patch', async () => {
    const res = await app.inject({
      method: 'PATCH',
      url: '/api/income/deductions/0190f3a0-0000-7000-8000-000000000001',
      payload: {},
    })
    expect(res.statusCode).toBe(400)
    expect(res.json()).toMatchObject({ message: 'Informe ao menos um campo para atualizar' })
  })

  it('rejects an invalid projection month', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/income/projection?month=13' })
    expect(res.statusCode).toBe(400)
    expect(res.json()).toMatchObject({ message: 'Mês inválido' })
  })
})
