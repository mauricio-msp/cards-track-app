import { describe, expect, it, vi } from 'vitest'

import { GetIncomeUseCase } from '@/modules/income/application/use-cases/get-income/get-income.use-case'
import { GetProjectionUseCase } from '@/modules/income/application/use-cases/get-projection/get-projection.use-case'
import { ManageIncomeRecordsUseCase } from '@/modules/income/application/use-cases/manage-income-records/manage-income-records.use-case'
import { UpdateIncomeSettingsUseCase } from '@/modules/income/application/use-cases/update-income-settings/update-income-settings.use-case'
import {
  IncomeMemberNotFoundError,
  IncomeRecordNotFoundError,
} from '@/modules/income/domain/errors/income.errors'
import type {
  IIncomeRepository,
  IncomeSettingsRecord,
} from '@/modules/income/domain/repositories/income.repository.interface'

const USER = 'user-1'
const ME = { id: 'm-me', name: 'Maurício' }
const OTHER = { id: 'm-other', name: 'Ilana' }
const NOW = new Date(2026, 11, 1, 10) // dez/2026 local

// Typed so that a new settings column breaks the fixtures at compile time
const BASE_SETTINGS: IncomeSettingsRecord = {
  memberId: null,
  calculateTaxes: true,
  dependents: 0,
  salaryPayDay: null,
  balanceDate: null,
  emergencyReserve: null,
  saveSurplus: true,
  cdiAnnualRate: null,
  cdiPercentage: null,
}
const settingsOf = (patch: Partial<IncomeSettingsRecord>): IncomeSettingsRecord => ({
  ...BASE_SETTINGS,
  ...patch,
})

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
      balanceDate: null,
      emergencyReserve: null,
      saveSurplus: true,
      cdiAnnualRate: null,
      cdiPercentage: null,
    })
  })

  it('uses the configured member while it is active', async () => {
    const repo = makeRepo({
      findSettings: vi.fn().mockResolvedValue(settingsOf({ memberId: OTHER.id })),
      findOwnedActiveMember: vi.fn().mockResolvedValue(OTHER),
    })
    const result = await new GetIncomeUseCase(repo).execute(USER)
    expect(result.settings.memberId).toBe(OTHER.id)
    expect(repo.findTitularMember).not.toHaveBeenCalled()
  })

  it('returns the informed emergency reserve', async () => {
    const repo = makeRepo({
      findSettings: vi
        .fn()
        .mockResolvedValue(settingsOf({ balanceDate: '2026-12-01', emergencyReserve: 500000 })),
    })
    const result = await new GetIncomeUseCase(repo).execute(USER)
    expect(result.settings).toMatchObject({ emergencyReserve: 500000 })
  })

  it('returns the surplus and yield settings', async () => {
    const repo = makeRepo({
      findSettings: vi.fn().mockResolvedValue(
        settingsOf({
          balanceDate: '2026-12-01',
          emergencyReserve: 500000,
          saveSurplus: false,
          cdiAnnualRate: 1490,
          cdiPercentage: 10000,
        }),
      ),
    })
    const result = await new GetIncomeUseCase(repo).execute(USER)
    expect(result.settings).toMatchObject({
      saveSurplus: false,
      cdiAnnualRate: 1490,
      cdiPercentage: 10000,
    })
  })

  it('ignores a configured member that was deleted', async () => {
    const repo = makeRepo({
      findSettings: vi.fn().mockResolvedValue(settingsOf({ memberId: 'gone' })),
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
      findSettings: vi.fn().mockResolvedValue(settingsOf({ calculateTaxes: false })),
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

  it('dates the reserve at the start of the month', async () => {
    const repo = makeRepo()
    const midMonth = () => new Date(2026, 11, 8, 10)
    await new UpdateIncomeSettingsUseCase(repo, midMonth).execute(USER, {
      emergencyReserve: 500000,
    })
    expect(repo.upsertSettings).toHaveBeenCalledWith(USER, {
      emergencyReserve: 500000,
      balanceDate: '2026-12-01',
    })
  })

  it('clears the emergency reserve with null', async () => {
    const repo = makeRepo()
    await new UpdateIncomeSettingsUseCase(repo, () => new Date(2026, 11, 20)).execute(USER, {
      emergencyReserve: null,
    })
    expect(repo.upsertSettings).toHaveBeenCalledWith(USER, {
      emergencyReserve: null,
      balanceDate: '2026-12-01',
    })
  })

  it('saves the surplus and yield settings without touching the reserve date', async () => {
    const repo = makeRepo()
    await new UpdateIncomeSettingsUseCase(repo, () => NOW).execute(USER, {
      saveSurplus: false,
      cdiAnnualRate: 1490,
      cdiPercentage: 10000,
    })
    expect(repo.upsertSettings).toHaveBeenCalledWith(USER, {
      saveSurplus: false,
      cdiAnnualRate: 1490,
      cdiPercentage: 10000,
    })
  })

  it('clears the yield rates with null', async () => {
    const repo = makeRepo()
    await new UpdateIncomeSettingsUseCase(repo, () => NOW).execute(USER, {
      cdiAnnualRate: null,
      cdiPercentage: null,
    })
    expect(repo.upsertSettings).toHaveBeenCalledWith(USER, {
      cdiAnnualRate: null,
      cdiPercentage: null,
    })
  })

  it('keeps the reserve date when the reserve is not sent', async () => {
    const repo = makeRepo()
    await new UpdateIncomeSettingsUseCase(repo, () => NOW).execute(USER, { dependents: 1 })
    expect(repo.upsertSettings).toHaveBeenCalledWith(USER, { dependents: 1 })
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
  const settings = settingsOf({ calculateTaxes: false, balanceDate: '2026-12-02' })
  // Gross 7.713,26 without taxes, minus the 12,00 fixed deduction
  const NET = 771326 - 1200

  it('starts with what came in the month before and walks 12 months', async () => {
    const repo = makeRepo({ findSettings: vi.fn().mockResolvedValue(settings) })
    const result = await new GetProjectionUseCase(repo, () => NOW).execute(USER, {})

    // December starts with November's salary (paid on 30/11): every December event counts
    expect(result.balanceDate).toBe('2026-12-00')
    expect(result.months).toHaveLength(12)
    const [dec, jan] = result.months
    expect(dec.withExtras.openingBalance).toBe(NET)
    expect(dec.withoutExtras.openingBalance).toBe(NET)
    // Salary paid on the last business day (31/12) and carried into January
    expect(dec.salary.payDate).toBe('2026-12-31')
    expect(jan.withExtras.openingBalance).toBe(dec.withExtras.closingBalance)
  })

  it('counts bills already paid this month: the flow starts on day 1', async () => {
    const repo = makeRepo({
      findSettings: vi.fn().mockResolvedValue({ ...settings, balanceDate: '2026-12-08' }),
      listFixedExpenseInstallments: vi.fn().mockResolvedValue([
        {
          fixedExpenseId: 'casa',
          name: 'Financiamento',
          dueDate: '2026-12-07',
          amount: 210126,
          isEstimated: false,
        },
      ]),
    })
    const [dec] = (await new GetProjectionUseCase(repo, () => NOW).execute(USER, {})).months
    expect(dec.bills.map(b => b.date)).toEqual(['2026-12-07'])
    expect(dec.withExtras.openingBalance).toBe(NET)
    expect(dec.withExtras.result).toBe(dec.withExtras.receiptsTotal - 210126)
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

  it('adds last month extras to the opening only with extras (user report, QA BUG-03)', async () => {
    const extra = (id: string, month: number, amount: number) => ({
      id,
      kind: 'other' as const,
      description: null,
      month,
      year: 2026,
      amount,
      receivedDay: 30,
      startDate: null,
      endDate: null,
    })
    const repo = makeRepo({
      findSettings: vi.fn().mockResolvedValue(settings),
      listExtras: vi.fn().mockResolvedValue([
        extra('t1', 10, 387600), // 13th, 1st part, in November
        extra('x1', 10, 19716), // October difference, paid in November
        extra('old', 9, 50000), // October: already spent
      ]),
    })
    const [dec] = (await new GetProjectionUseCase(repo, () => NOW).execute(USER, {})).months
    expect(dec.withExtras.openingBalance).toBe(NET + 387600 + 19716)
    expect(dec.withoutExtras.openingBalance).toBe(NET)
  })

  it('starts past periods with what came in the month before them', async () => {
    const repo = makeRepo({ findSettings: vi.fn().mockResolvedValue(settings) })
    const project = (month: number) =>
      new GetProjectionUseCase(repo, () => NOW).execute(USER, { month, year: 2026 })
    // no salary before January 2026
    expect((await project(0)).months[0].withExtras.openingBalance).toBe(0)
    expect((await project(1)).months[0].withExtras.openingBalance).toBe(NET)
  })

  it('feeds the emergency reserve from the balance month on', async () => {
    const repo = makeRepo({
      findSettings: vi.fn().mockResolvedValue({ ...settings, emergencyReserve: 500000 }),
    })
    const result = await new GetProjectionUseCase(repo, () => NOW).execute(USER, {})
    expect(result.emergencyReserve).toBe(500000)
    const [dec, jan] = result.months
    expect(dec.withExtras.reserveOpening).toBe(500000)
    expect(dec.withoutExtras.reserveOpening).toBe(500000)
    expect(jan.withExtras.reserveOpening).toBe(dec.withExtras.reserveClosing)
  })

  it('gives past periods no reserve limit (unknown reserve)', async () => {
    const repo = makeRepo({
      findSettings: vi.fn().mockResolvedValue({ ...settings, emergencyReserve: 500000 }),
    })
    const past = await new GetProjectionUseCase(repo, () => NOW).execute(USER, {
      month: 0,
      year: 2026,
    })
    expect(past.emergencyReserve).toBeNull()
    expect(past.months[0].withExtras.reserveOpening).toBeNull()
  })

  it('tracks no reserve when it was never informed', async () => {
    const repo = makeRepo({ findSettings: vi.fn().mockResolvedValue(settings) })
    const result = await new GetProjectionUseCase(repo, () => NOW).execute(USER, {})
    expect(result.emergencyReserve).toBeNull()
    expect(result.months[0].withExtras.reserveClosing).toBeNull()
  })

  it('sends the surplus to the reserve on salary day by default (PRD sobra-salario-reserva-rendimento)', async () => {
    const repo = makeRepo({
      findSettings: vi.fn().mockResolvedValue({ ...settings, emergencyReserve: 500000 }),
    })
    const result = await new GetProjectionUseCase(repo, () => NOW).execute(USER, {})
    const [dec, jan] = result.months
    expect(result.reserveRule).toEqual({
      simulated: true,
      saveSurplus: true,
      cdiAnnualRate: null,
      cdiPercentage: null,
    })
    // No bills: what came in November goes to the reserve before the December salary
    expect(dec.withExtras.reserveDeposit).toEqual({ date: '2026-12-31', amount: NET })
    expect(dec.withExtras.closingBalance).toBe(NET)
    expect(dec.withExtras.reserveClosing).toBe(500000 + NET)
    // No rate informed: no yield
    expect(dec.withExtras.reserveYield).toBe(0)
    expect(jan.withExtras.openingBalance).toBe(NET)
  })

  it('applies the yield and the surplus option from the settings', async () => {
    const repo = makeRepo({
      findSettings: vi.fn().mockResolvedValue({
        ...settings,
        emergencyReserve: 500000,
        saveSurplus: false,
        cdiAnnualRate: 1490,
        cdiPercentage: 10000,
      }),
    })
    const result = await new GetProjectionUseCase(repo, () => NOW).execute(USER, {})
    const [dec] = result.months
    expect(result.reserveRule).toEqual({
      simulated: true,
      saveSurplus: false,
      cdiAnnualRate: 1490,
      cdiPercentage: 10000,
    })
    expect(dec.withExtras.reserveDeposit).toBeNull()
    expect(dec.withExtras.closingBalance).toBe(NET * 2)
    expect(dec.withExtras.reserveYield).toBe(5821)
    expect(dec.withExtras.reserveClosing).toBe(505821)
  })

  it('sends the surplus with no settings saved yet', async () => {
    const result = await new GetProjectionUseCase(makeRepo(), () => NOW).execute(USER, {})
    expect(result.reserveRule).toMatchObject({ simulated: true, saveSurplus: true })
    expect(result.months[0].withExtras.reserveDeposit).not.toBeNull()
  })

  it('simulates neither deposits nor yield in past periods', async () => {
    const repo = makeRepo({
      findSettings: vi.fn().mockResolvedValue({
        ...settings,
        emergencyReserve: 500000,
        cdiAnnualRate: 1490,
        cdiPercentage: 10000,
      }),
    })
    const past = await new GetProjectionUseCase(repo, () => NOW).execute(USER, {
      month: 0,
      year: 2026,
    })
    // The settings are still reported; `simulated` tells the period runs without them
    expect(past.reserveRule).toMatchObject({ simulated: false, saveSurplus: true })
    for (const month of past.months) {
      expect(month.withExtras.reserveDeposit).toBeNull()
      expect(month.withExtras.reserveYield).toBe(0)
    }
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

  it('leaves an advance invoice payment out and shows the net invoice on the due date (user report)', async () => {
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

    // One month past the window: the cycle after the last month needs its bills
    expect(repo.listInvoicePayments).toHaveBeenCalledWith(USER, { month: 11, year: 2027 })
    expect(dec.bills.filter(b => b.type === 'card').map(b => [b.date, b.amount])).toEqual([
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

    // the 1.500 paid in advance settles December and January drops to 2.700
    expect(dec.bills.filter(b => b.type === 'card')).toEqual([])
    expect(jan.bills.filter(b => b.type === 'card').map(b => [b.date, b.amount])).toEqual([
      ['2027-01-10', 270000],
    ])
  })

  it('generates recurring fixed expenses for the whole window and the month after it first', async () => {
    const ensure = vi.fn()
    await new GetProjectionUseCase(makeRepo(), () => NOW, ensure).execute(USER, {})
    expect(ensure).toHaveBeenCalledWith(USER, '2027-12-31')
  })

  it('reads the bills of the month after the window (PRD reserva-sobra-sem-uso RF-8)', async () => {
    const repo = makeRepo({ findSettings: vi.fn().mockResolvedValue(settings) })
    await new GetProjectionUseCase(repo, () => NOW).execute(USER, {})
    expect(repo.sumCardInstallmentsByMonth).toHaveBeenCalledWith(
      ME.id,
      USER,
      { month: 11, year: 2026 },
      { month: 11, year: 2027 },
    )
    expect(repo.listFixedExpenseInstallments).toHaveBeenCalledWith(
      ME.id,
      USER,
      '2026-12-01',
      '2027-12-31',
    )
  })

  it('keeps in the account, on the last month shown, what the month after it is short of', async () => {
    const repo = makeRepo({
      findSettings: vi.fn().mockResolvedValue({ ...settings, emergencyReserve: 500000 }),
      listFixedExpenseInstallments: vi.fn().mockResolvedValue([
        {
          fixedExpenseId: 'big',
          name: 'Conta grande',
          dueDate: '2027-12-05',
          amount: NET * 2,
          isEstimated: false,
        },
      ]),
    })
    const result = await new GetProjectionUseCase(repo, () => NOW).execute(USER, {})
    expect(result.months).toHaveLength(12)
    const last = result.months[11]
    expect(last).toMatchObject({ month: 10, year: 2027 })
    // Nov/2027 salary (30/11) covers only half of the 05/12 bill: October's salary stays
    expect(last.withExtras.reserveRetained).toEqual({
      date: '2027-11-30',
      amount: NET,
      shortfallDate: '2027-12-05',
    })
    expect(last.withoutExtras.reserveRetained).toEqual(last.withExtras.reserveRetained)
    expect(last.withExtras.reserveDeposit).toBeNull()
    expect(result.months.flatMap(m => m.bills)).toEqual([])
  })

  it('keeps nothing in past periods', async () => {
    // A bill the January salary cannot pay would make December keep money, if it were simulated
    const repo = makeRepo({
      findSettings: vi.fn().mockResolvedValue(settings),
      listFixedExpenseInstallments: vi.fn().mockResolvedValue([
        {
          fixedExpenseId: 'big',
          name: 'Conta grande',
          dueDate: '2026-02-05',
          amount: NET * 2,
          isEstimated: false,
        },
      ]),
    })
    const past = await new GetProjectionUseCase(repo, () => NOW).execute(USER, {
      month: 0,
      year: 2026,
    })
    for (const month of past.months) {
      expect(month.withExtras.reserveRetained).toBeNull()
      expect(month.withoutExtras.reserveRetained).toBeNull()
      expect(month.withExtras.reserveDeposit).toBeNull()
    }
  })
})
