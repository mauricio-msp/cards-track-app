import { describe, expect, it, vi } from 'vitest'

import { GetIncomeUseCase } from '@/modules/income/application/use-cases/get-income/get-income.use-case'
import { GetProjectionUseCase } from '@/modules/income/application/use-cases/get-projection/get-projection.use-case'
import { ManageIncomeRecordsUseCase } from '@/modules/income/application/use-cases/manage-income-records/manage-income-records.use-case'
import { UpdateIncomeSettingsUseCase } from '@/modules/income/application/use-cases/update-income-settings/update-income-settings.use-case'
import {
  IncomeMemberNotFoundError,
  IncomeRecordNotFoundError,
} from '@/modules/income/domain/errors/income.errors'
import type { IIncomeRepository } from '@/modules/income/domain/repositories/income.repository.interface'

const USER = 'user-1'
const ME = { id: 'm-me', name: 'Maurício' }
const OTHER = { id: 'm-other', name: 'Ilana' }
const NOW = new Date(2026, 11, 1, 10) // dez/2026 local

const makeRepo = (overrides: Partial<IIncomeRepository> = {}): IIncomeRepository => ({
  findOwnedActiveMember: vi.fn().mockResolvedValue(null),
  findTitularMember: vi.fn().mockResolvedValue(ME),
  findSettings: vi.fn().mockResolvedValue(null),
  upsertSettings: vi.fn(),
  listSalaries: vi
    .fn()
    .mockResolvedValue([{ id: 's1', grossAmount: 771326, effectiveMonth: 0, effectiveYear: 2026 }]),
  upsertSalary: vi.fn().mockResolvedValue({ id: 's1' }),
  deleteSalary: vi.fn().mockResolvedValue(true),
  listDeductions: vi.fn().mockResolvedValue([{ id: 'd1', name: 'Desconto fixo', amount: 1200 }]),
  createDeduction: vi.fn().mockResolvedValue({ id: 'd1' }),
  updateDeduction: vi.fn().mockResolvedValue(true),
  deleteDeduction: vi.fn().mockResolvedValue(true),
  listExtras: vi.fn().mockResolvedValue([]),
  createExtras: vi.fn().mockResolvedValue({ ids: ['e1'] }),
  updateExtra: vi.fn().mockResolvedValue(true),
  deleteExtra: vi.fn().mockResolvedValue(true),
  sumCardInstallmentsByMonth: vi.fn().mockResolvedValue([]),
  listInvoicePayments: vi.fn().mockResolvedValue([]),
  listInvoiceGrossTotals: vi.fn().mockResolvedValue([]),
  listFixedExpenseInstallments: vi.fn().mockResolvedValue([]),
  ...overrides,
})

describe('projection member resolution', () => {
  it('falls back to the titular member when nothing is configured', async () => {
    const result = await new GetIncomeUseCase(makeRepo()).execute(USER)
    expect(result.settings).toEqual({
      memberId: 'm-me',
      memberName: 'Maurício',
      calculateTaxes: true,
      dependents: 0,
      salaryPayDay: null,
      savingsBalance: 0,
      balanceDate: null,
    })
  })

  it('uses the configured member while it is active', async () => {
    const repo = makeRepo({
      findSettings: vi
        .fn()
        .mockResolvedValue({ memberId: OTHER.id, calculateTaxes: true, dependents: 0 }),
      findOwnedActiveMember: vi.fn().mockResolvedValue(OTHER),
    })
    const result = await new GetIncomeUseCase(repo).execute(USER)
    expect(result.settings.memberId).toBe(OTHER.id)
    expect(repo.findTitularMember).not.toHaveBeenCalled()
  })

  it('ignores a configured member that was deleted', async () => {
    const repo = makeRepo({
      findSettings: vi
        .fn()
        .mockResolvedValue({ memberId: 'gone', calculateTaxes: true, dependents: 0 }),
    })
    const result = await new GetIncomeUseCase(repo).execute(USER)
    expect(result.settings.memberId).toBe(ME.id)
  })
})

describe('GetIncomeUseCase — payslip per salary version', () => {
  it('returns the taxed payslip and extra-income estimates', async () => {
    const result = await new GetIncomeUseCase(makeRepo()).execute(USER)
    expect(result.salaries[0].payslip).toEqual({
      gross: 771326,
      inss: 88138,
      irrf: 97004,
      deductions: 1200,
      net: 584984,
    })
    expect(result.salaries[0].estimates.thirteenthFirst).toBe(385663)
  })

  it('skips withholdings when the user turned taxes off', async () => {
    const repo = makeRepo({
      findSettings: vi
        .fn()
        .mockResolvedValue({ memberId: null, calculateTaxes: false, dependents: 0 }),
    })
    const result = await new GetIncomeUseCase(repo).execute(USER)
    expect(result.salaries[0].payslip.net).toBe(770126)
  })
})

describe('UpdateIncomeSettingsUseCase', () => {
  it('saves tax settings without a member', async () => {
    const repo = makeRepo()
    await new UpdateIncomeSettingsUseCase(repo).execute(USER, {
      calculateTaxes: false,
      dependents: 2,
    })
    expect(repo.findOwnedActiveMember).not.toHaveBeenCalled()
    expect(repo.upsertSettings).toHaveBeenCalledWith(USER, { calculateTaxes: false, dependents: 2 })
  })

  it('rejects a member of another user', async () => {
    const repo = makeRepo()
    await expect(
      new UpdateIncomeSettingsUseCase(repo).execute(USER, { memberId: OTHER.id }),
    ).rejects.toBeInstanceOf(IncomeMemberNotFoundError)
    expect(repo.upsertSettings).not.toHaveBeenCalled()
  })

  it('saves an owned member', async () => {
    const repo = makeRepo({ findOwnedActiveMember: vi.fn().mockResolvedValue(ME) })
    await new UpdateIncomeSettingsUseCase(repo).execute(USER, { memberId: ME.id })
    expect(repo.upsertSettings).toHaveBeenCalledWith(USER, { memberId: ME.id })
  })
})

describe('ManageIncomeRecordsUseCase', () => {
  it.each([
    ['deleteSalary', 'Salário'],
    ['deleteDeduction', 'Desconto'],
    ['deleteExtra', 'Renda extra'],
  ] as const)('%s throws not found when nothing owned matched', async (method, label) => {
    const repo = makeRepo({ [method]: vi.fn().mockResolvedValue(false) })
    const promise = new ManageIncomeRecordsUseCase(repo)[method]('x', USER)
    await expect(promise).rejects.toBeInstanceOf(IncomeRecordNotFoundError)
    await expect(promise).rejects.toThrow(label)
  })

  it('scopes updates to the owner', async () => {
    const repo = makeRepo()
    const useCase = new ManageIncomeRecordsUseCase(repo)
    await useCase.updateDeduction('d1', USER, { amount: 1500 })
    await useCase.updateExtra('e1', USER, { amount: 100 })
    expect(repo.updateDeduction).toHaveBeenCalledWith('d1', USER, { amount: 1500 })
    expect(repo.updateExtra).toHaveBeenCalledWith('e1', USER, { amount: 100 })
  })

  it('rejects updates of records not owned', async () => {
    const repo = makeRepo({ updateExtra: vi.fn().mockResolvedValue(false) })
    await expect(
      new ManageIncomeRecordsUseCase(repo).updateExtra('e1', USER, { amount: 1 }),
    ).rejects.toBeInstanceOf(IncomeRecordNotFoundError)
  })
})

describe('vacation entries', () => {
  it('derives the payment month from the start (2 days before) and keeps the period', async () => {
    const repo = makeRepo()
    await new ManageIncomeRecordsUseCase(repo).createExtras(USER, {
      kind: 'vacation',
      entries: [{ amount: 465200, startDate: '2027-01-01', endDate: '2027-01-30' }],
    })
    expect(repo.createExtras).toHaveBeenCalledWith(USER, {
      kind: 'vacation',
      description: undefined,
      entries: [
        {
          month: 11,
          year: 2026,
          amount: 465200,
          receivedDay: null,
          startDate: '2027-01-01',
          endDate: '2027-01-30',
        },
      ],
    })
  })

  it('moves the payment month when the period changes', async () => {
    const repo = makeRepo()
    await new ManageIncomeRecordsUseCase(repo).updateExtra('v1', USER, {
      startDate: '2026-12-16',
      endDate: '2026-12-31',
    })
    expect(repo.updateExtra).toHaveBeenCalledWith('v1', USER, {
      startDate: '2026-12-16',
      endDate: '2026-12-31',
      month: 11,
      year: 2026,
    })
  })
})

describe('GetProjectionUseCase — cash flow', () => {
  const settings = {
    memberId: null,
    calculateTaxes: false,
    dependents: 0,
    salaryPayDay: null,
    savingsBalance: 992300,
    balanceDate: '2026-12-02',
  }

  it('starts from the account balance on its date and walks 12 months', async () => {
    const repo = makeRepo({ findSettings: vi.fn().mockResolvedValue(settings) })
    const result = await new GetProjectionUseCase(repo, () => NOW).execute(USER, {})

    expect(result.balanceDate).toBe('2026-12-02')
    expect(result.months).toHaveLength(12)
    const [dec, jan] = result.months
    expect(dec.withExtras.openingBalance).toBe(992300)
    // Salary paid on the last business day (31/12) and carried into January
    expect(dec.salary.payDate).toBe('2026-12-31')
    expect(jan.withExtras.openingBalance).toBe(dec.withExtras.closingBalance)
  })

  it('keeps the balance going into later periods', async () => {
    const repo = makeRepo({ findSettings: vi.fn().mockResolvedValue(settings) })
    const now = await new GetProjectionUseCase(repo, () => NOW).execute(USER, {})
    const later = await new GetProjectionUseCase(repo, () => NOW).execute(USER, {
      month: 11,
      year: 2027,
    })
    expect(later.months[0]).toMatchObject({ month: 11, year: 2027 })
    expect(later.months[0].withExtras.openingBalance).toBe(now.months[11].withExtras.closingBalance)
  })

  it('starts past periods from zero', async () => {
    const repo = makeRepo({ findSettings: vi.fn().mockResolvedValue(settings) })
    const past = await new GetProjectionUseCase(repo, () => NOW).execute(USER, {
      month: 0,
      year: 2026,
    })
    expect(past.months[0].withExtras.openingBalance).toBe(0)
  })

  it('dates extras: explicit day, vacation 2 days before the start', async () => {
    const repo = makeRepo({
      findSettings: vi.fn().mockResolvedValue(settings),
      listExtras: vi.fn().mockResolvedValue([
        {
          id: 't2',
          kind: 'thirteenth',
          description: null,
          month: 11,
          year: 2026,
          amount: 200521,
          receivedDay: 18,
          startDate: null,
          endDate: null,
        },
        {
          id: 'v1',
          kind: 'vacation',
          description: null,
          month: 11,
          year: 2026,
          amount: 465200,
          receivedDay: null,
          startDate: '2026-12-16',
          endDate: '2026-12-31',
        },
      ]),
    })
    const result = await new GetProjectionUseCase(repo, () => NOW).execute(USER, {})
    const receipts = result.months[0].withExtras.receipts.map(r => [r.id, r.date])
    expect(receipts).toEqual([
      ['v1', '2026-12-14'],
      ['t2', '2026-12-18'],
      ['salary-2026-11', '2026-12-31'],
    ])
  })

  it('shows a partial invoice payment on its date and the net invoice on the due date', async () => {
    const repo = makeRepo({
      findSettings: vi.fn().mockResolvedValue(settings),
      sumCardInstallmentsByMonth: vi
        .fn()
        .mockResolvedValue([
          { cardId: 'nu', name: 'nubank', dueDay: 10, month: 11, year: 2026, amount: 420000 },
        ]),
      listInvoicePayments: vi
        .fn()
        .mockResolvedValue([
          { id: 'p1', cardId: 'nu', month: 11, year: 2026, amount: 120000, paidAt: '2026-12-05' },
        ]),
      listInvoiceGrossTotals: vi
        .fn()
        .mockResolvedValue([{ cardId: 'nu', month: 11, year: 2026, grossTotal: 420000 }]),
    })
    const [dec] = (await new GetProjectionUseCase(repo, () => NOW).execute(USER, {})).months

    expect(repo.listInvoicePayments).toHaveBeenCalledWith(USER, { month: 10, year: 2027 })
    expect(dec.bills.filter(b => b.type === 'card').map(b => [b.date, b.amount])).toEqual([
      ['2026-12-05', 120000],
      ['2026-12-10', 300000],
    ])
  })

  it('applies the credit of a payment beyond a shrunken invoice to the next bill (QA BUG-02)', async () => {
    const repo = makeRepo({
      findSettings: vi.fn().mockResolvedValue(settings),
      sumCardInstallmentsByMonth: vi.fn().mockResolvedValue([
        { cardId: 'nu', name: 'nubank', dueDay: 10, month: 11, year: 2026, amount: 120000 },
        { cardId: 'nu', name: 'nubank', dueDay: 10, month: 0, year: 2027, amount: 300000 },
      ]),
      listInvoicePayments: vi
        .fn()
        .mockResolvedValue([
          { id: 'p1', cardId: 'nu', month: 11, year: 2026, amount: 150000, paidAt: '2026-12-05' },
        ]),
      listInvoiceGrossTotals: vi.fn().mockResolvedValue([
        { cardId: 'nu', month: 11, year: 2026, grossTotal: 120000 },
        { cardId: 'nu', month: 0, year: 2027, grossTotal: 300000 },
      ]),
    })
    const [dec, jan] = (await new GetProjectionUseCase(repo, () => NOW).execute(USER, {})).months

    // the full 1.500 leaves on 05/12; December is settled and January drops to 2.700
    expect(dec.bills.filter(b => b.type === 'card').map(b => [b.date, b.amount])).toEqual([
      ['2026-12-05', 120000],
      ['2026-12-05', 30000],
    ])
    expect(jan.bills.filter(b => b.type === 'card').map(b => [b.date, b.amount])).toEqual([
      ['2027-01-10', 270000],
    ])
  })

  it('generates recurring fixed expenses for the whole window first', async () => {
    const ensure = vi.fn()
    await new GetProjectionUseCase(makeRepo(), () => NOW, ensure).execute(USER, {})
    expect(ensure).toHaveBeenCalledWith(USER, '2027-11-30')
  })
})
