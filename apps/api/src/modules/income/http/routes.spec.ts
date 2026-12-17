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
  const updateSettings = { execute: vi.fn() }
  const getProjection = { execute: vi.fn() }
  const controller = new IncomeController({
    getIncome: { execute: vi.fn() },
    updateSettings,
    records,
    getProjection,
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

  it.each([
    [-1, 'Saldo da reserva não pode ser negativo'],
    [10.5, 'Saldo da reserva deve ser em centavos (inteiro)'],
    ['100', 'Saldo da reserva inválido'],
  ])('rejects emergency reserve %o', async (emergencyReserve, message) => {
    const res = await app.inject({
      method: 'PUT',
      url: '/api/income/settings',
      payload: { emergencyReserve },
    })
    expect(res.statusCode).toBe(400)
    expect(res.json()).toMatchObject({ message })
  })

  it.each([[0], [500000], [null]])('accepts emergency reserve %o', async emergencyReserve => {
    const res = await app.inject({
      method: 'PUT',
      url: '/api/income/settings',
      payload: { emergencyReserve },
    })
    expect(res.statusCode).toBe(200)
    expect(updateSettings.execute).toHaveBeenLastCalledWith('user-1', { emergencyReserve })
  })

  it.each([
    [{ cdiAnnualRate: 0 }, 'Taxa do CDI inválida'],
    [{ cdiAnnualRate: 1.5 }, 'Taxa do CDI inválida'],
    [{ cdiAnnualRate: 10001 }, 'Taxa do CDI inválida'],
    [{ cdiPercentage: 0 }, 'Percentual do CDI inválido'],
    [{ cdiPercentage: 100.5 }, 'Percentual do CDI inválido'],
    [{ cdiPercentage: 100001 }, 'Percentual do CDI inválido'],
    [{ saveSurplus: 'x' }, 'Opção de guardar a sobra inválida'],
  ])('rejects surplus/yield settings %o', async (payload, message) => {
    const res = await app.inject({ method: 'PUT', url: '/api/income/settings', payload })
    expect(res.statusCode).toBe(400)
    expect(res.json()).toMatchObject({ message })
  })

  it.each([
    [{ saveSurplus: false }],
    [{ cdiAnnualRate: 1490, cdiPercentage: 10000 }],
    [{ cdiAnnualRate: null, cdiPercentage: null }],
    [{ cdiAnnualRate: 10000, cdiPercentage: 100000 }],
  ])('accepts surplus/yield settings %o', async payload => {
    const res = await app.inject({ method: 'PUT', url: '/api/income/settings', payload })
    expect(res.statusCode).toBe(200)
    expect(updateSettings.execute).toHaveBeenLastCalledWith('user-1', payload)
  })

  it('serializes the reserve fields of the projection', async () => {
    const flow = {
      openingBalance: 50000,
      receipts: [],
      receiptsTotal: 0,
      result: -170000,
      closingBalance: 0,
      lowestBalance: 0,
      lowestBalanceDate: null,
      reserveOpening: 500000,
      reserveClosing: 380000,
      reserveUsed: 120000,
      reserveWithdrawals: [{ eventId: 'f1', date: '2027-01-05', amount: 120000 }],
      reserveDepletedOn: null,
      reserveDeposit: { date: '2027-01-29', amount: 30000 },
      reserveRetained: { date: '2027-01-29', amount: 20000, shortfallDate: '2027-02-05' },
      reserveYield: 4424,
    }
    const salary = {
      gross: 0,
      inss: 0,
      irrf: 0,
      deductions: 0,
      net: 0,
      workedDays: 0,
      payDate: '2027-01-29',
    }
    getProjection.execute.mockResolvedValueOnce({
      memberId: null,
      balanceDate: '2026-12-31',
      emergencyReserve: 500000,
      reserveRule: {
        simulated: true,
        saveSurplus: true,
        cdiAnnualRate: 1490,
        cdiPercentage: 10000,
      },
      months: [
        {
          month: 0,
          year: 2027,
          bills: [],
          billsTotal: 170000,
          hasEstimated: false,
          salary,
          salaryWithoutExtras: salary,
          withExtras: flow,
          withoutExtras: { ...flow, reserveRetained: null },
        },
      ],
    })
    const res = await app.inject({ method: 'GET', url: '/api/income/projection' })
    expect(res.statusCode).toBe(200)
    expect(res.json()).toMatchObject({
      emergencyReserve: 500000,
      reserveRule: {
        simulated: true,
        saveSurplus: true,
        cdiAnnualRate: 1490,
        cdiPercentage: 10000,
      },
      months: [
        {
          withExtras: {
            reserveUsed: 120000,
            reserveClosing: 380000,
            reserveDeposit: { date: '2027-01-29', amount: 30000 },
            reserveRetained: { date: '2027-01-29', amount: 20000, shortfallDate: '2027-02-05' },
            reserveYield: 4424,
          },
          withoutExtras: { reserveRetained: null },
        },
      ],
    })
  })

  it('rejects an invalid projection month', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/income/projection?month=13' })
    expect(res.statusCode).toBe(400)
    expect(res.json()).toMatchObject({ message: 'Mês inválido' })
  })
})
