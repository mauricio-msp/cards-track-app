import fastify from 'fastify'
import {
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from 'fastify-type-provider-zod'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { fixedExpensesRoutes } from '@/modules/fixed-expenses/http/routes'

// Body validation runs before the auth preHandler; mock it so the module graph does not pull
// better-auth / env.
vi.mock('@/middleware/auth', () => ({
  authMiddleware: vi.fn(async (req: { user?: unknown }) => {
    req.user = { id: 'user-1' }
  }),
}))

const EXPENSE_ID = '0190f3a0-0000-7000-8000-000000000010'
const MEMBER_ID = '0190f3a0-0000-7000-8000-000000000002'

describe('fixed-expenses routes — validation', () => {
  const create = {
    handle: vi.fn((_b, _u, reply) => reply.status(201).send({ fixedExpense: { id: 'x' } })),
  }
  const updateInstallment = {
    handle: vi.fn((_i, _n, _b, _u, reply) => reply.status(200).send({ message: 'ok' })),
  }
  const pending = {
    handle: vi.fn((_u, reply) => reply.status(200).send({ items: [] })),
  }
  const app = fastify().withTypeProvider<ZodTypeProvider>()

  beforeAll(async () => {
    app.setValidatorCompiler(validatorCompiler)
    app.setSerializerCompiler(serializerCompiler)
    await app.register(
      fixedExpensesRoutes({
        createFixedExpense: create,
        getFixedExpenses: { handle: vi.fn() },
        getFixedExpense: { handle: vi.fn() },
        updateFixedExpense: {
          handle: vi.fn((_i, _b, _u, reply) => reply.status(200).send({ message: 'ok' })),
        },
        deleteFixedExpense: { handle: vi.fn() },
        updateFixedExpenseInstallment: updateInstallment,
        payOverdueInstallments: { handle: vi.fn() },
        getMemberFixedExpenses: { handle: vi.fn() },
        getPendingEstimates: pending,
      } as never),
    )
    await app.ready()
  })

  afterAll(() => app.close())

  const validBody = {
    memberId: MEMBER_ID,
    name: 'Financiamento',
    dueDay: 7,
    firstDueDate: '2026-01-07',
    installmentsCount: 37,
    amount: 207000,
  }

  const post = (payload: object) =>
    app.inject({ method: 'POST', url: '/api/fixed-expenses', payload })

  it('accepts a valid body', async () => {
    const res = await post(validBody)
    expect(res.statusCode).toBe(201)
    expect(create.handle).toHaveBeenCalledTimes(1)
  })

  it.each([
    [{ dueDay: 32 }, 'Dia de vencimento deve ser entre 1 e 31'],
    [{ dueDay: 0 }, 'Dia de vencimento deve ser entre 1 e 31'],
    [{ installmentsCount: 0 }, 'Quantidade de parcelas deve ser entre 1 e 480'],
    [{ amount: 0 }, 'Valor deve ser maior que zero'],
    [{ amount: 10.5 }, 'Valor deve ser em centavos (inteiro)'],
    [{ firstDueDate: '07/01/2026' }, 'Data deve estar no formato AAAA-MM-DD'],
    [{ name: '   ' }, 'Nome é obrigatório'],
    [{ paidInstallments: 38 }, 'Parcelas pagas não pode passar do total de parcelas'],
    [{ firstDueDate: '2026-02-31' }, 'Data inválida'],
    [{ variableAmount: true }, 'Valor variável só vale para despesa recorrente'],
  ])('rejects %o with a PT-BR message', async (override, message) => {
    const res = await post({ ...validBody, ...override })
    expect(res.statusCode).toBe(400)
    expect(res.json()).toEqual({ message })
  })

  it('accepts a variable-amount recurring body', async () => {
    const res = await post({
      ...validBody,
      kind: 'recurring',
      installmentsCount: undefined,
      variableAmount: true,
    })
    expect(res.statusCode).toBe(201)
  })

  it('routes pending-estimates to its own handler, not to /:id', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/fixed-expenses/pending-estimates' })
    expect(res.statusCode).toBe(200)
    expect(res.json()).toEqual({ items: [] })
    expect(pending.handle).toHaveBeenCalledTimes(1)
  })

  it('accepts a variableAmount-only expense patch', async () => {
    const res = await app.inject({
      method: 'PATCH',
      url: `/api/fixed-expenses/${EXPENSE_ID}`,
      payload: { variableAmount: true },
    })
    expect(res.statusCode).toBe(200)
  })

  it('rejects an empty expense patch', async () => {
    const res = await app.inject({
      method: 'PATCH',
      url: `/api/fixed-expenses/${EXPENSE_ID}`,
      payload: {},
    })
    expect(res.statusCode).toBe(400)
    expect(res.json()).toEqual({ message: 'Informe ao menos um campo para atualizar' })
  })

  it('answers invalid route params in PT-BR', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/fixed-expenses/not-a-uuid' })
    expect(res.statusCode).toBe(400)
    expect(res.json()).toMatchObject({ message: 'Despesa fixa inválida' })
  })

  it('rejects an empty installment patch', async () => {
    const res = await app.inject({
      method: 'PATCH',
      url: `/api/fixed-expenses/${EXPENSE_ID}/installments/2`,
      payload: {},
    })
    expect(res.statusCode).toBe(400)
    expect(res.json()).toEqual({ message: 'Informe o valor ou o status de pagamento' })
    expect(updateInstallment.handle).not.toHaveBeenCalled()
  })

  it('accepts a dueDate-only installment patch and validates the date', async () => {
    const patch = (payload: object) =>
      app.inject({
        method: 'PATCH',
        url: `/api/fixed-expenses/${EXPENSE_ID}/installments/2`,
        payload,
      })
    expect((await patch({ dueDate: '2026-10-14' })).statusCode).toBe(200)
    const invalid = await patch({ dueDate: '2026-02-31' })
    expect(invalid.statusCode).toBe(400)
    expect(invalid.json().message).toBe('Data inválida')
  })

  it('accepts a paid-only installment patch', async () => {
    const res = await app.inject({
      method: 'PATCH',
      url: `/api/fixed-expenses/${EXPENSE_ID}/installments/2`,
      payload: { paid: true },
    })
    expect(res.statusCode).toBe(200)
    expect(updateInstallment.handle).toHaveBeenCalledWith(
      EXPENSE_ID,
      2,
      { paid: true },
      'user-1',
      expect.anything(),
      expect.anything(),
    )
  })
})
