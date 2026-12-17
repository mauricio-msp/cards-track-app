// @vitest-environment jsdom
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { Income, ProjectionMonth } from '@/features/projection/api/schemas'

import { IncomeSettingsDialog } from './income-settings-dialog'

const updateSettings = vi.fn()
const upsertSalary = vi.fn()
const mutation = (mutateAsync = vi.fn()) => ({ mutate: vi.fn(), mutateAsync, isPending: false })

let income: Income
let monthFlow: { data: ProjectionMonth | null; isPending: boolean; isError: boolean }

vi.mock('@/features/member/hooks', () => ({
  useMembers: () => ({ data: { members: [{ id: 'm1', name: 'Ana' }] } }),
}))
vi.mock('@/features/projection/hooks/use-income', () => ({
  useIncome: () => ({ data: income }),
  useCurrentMonthProjection: () => monthFlow,
  useUpdateIncomeSettings: () => mutation(updateSettings),
  useUpsertSalary: () => mutation(upsertSalary),
  useCreateDeduction: () => mutation(),
  useDeleteDeduction: () => mutation(),
  useDeleteSalary: () => mutation(),
}))

const makeIncome = (settings: Partial<Income['settings']> = {}): Income => ({
  settings: {
    memberId: 'm1',
    memberName: 'Ana',
    calculateTaxes: false,
    dependents: 0,
    salaryPayDay: null,
    balanceDate: '2026-12-01',
    emergencyReserve: null,
    saveSurplus: true,
    cdiAnnualRate: null,
    cdiPercentage: null,
    ...settings,
  },
  salaries: [],
  deductions: [],
  extras: [],
})

async function openAndFill() {
  const user = userEvent.setup()
  render(
    <IncomeSettingsDialog>
      <button type="button">Configurar</button>
    </IncomeSettingsDialog>,
  )
  await user.click(screen.getByRole('button', { name: 'Configurar' }))
  await user.type(await screen.findByLabelText('Salário bruto'), '400000')
  return user
}

describe('IncomeSettingsDialog - emergency reserve', () => {
  beforeEach(() => {
    updateSettings.mockReset().mockResolvedValue(undefined)
    upsertSalary.mockReset().mockResolvedValue(undefined)
    income = makeIncome()
    monthFlow = { data: null, isPending: false, isError: false }
  })

  it('sends the reserve informed', async () => {
    const user = await openAndFill()
    await user.type(screen.getByLabelText('Reserva de emergência no início do mês'), '500000')
    await user.click(screen.getByRole('button', { name: 'Salvar salário' }))

    await waitFor(() => expect(updateSettings).toHaveBeenCalled())
    expect(updateSettings.mock.calls[0][0]).toMatchObject({
      emergencyReserve: 500000,
    })
  })

  it('clears the reserve with null when the field is emptied', async () => {
    income = makeIncome({ emergencyReserve: 300000 })
    const user = await openAndFill()
    await user.clear(screen.getByLabelText('Reserva de emergência no início do mês'))
    await user.click(screen.getByRole('button', { name: 'Salvar salário' }))

    await waitFor(() => expect(updateSettings).toHaveBeenCalled())
    expect(updateSettings.mock.calls[0][0]).toMatchObject({
      emergencyReserve: null,
    })
  })

  it('has no account balance field: the month starts with what came in the month before', async () => {
    await openAndFill()
    expect(screen.queryByLabelText(/Saldo em conta/)).toBeNull()
    expect(screen.queryByRole('checkbox')).toBeNull()
  })

  it('keeps a reserve of zero as tracked (0, not null)', async () => {
    const user = await openAndFill()
    await user.type(screen.getByLabelText('Reserva de emergência no início do mês'), '0,00')
    await user.click(screen.getByRole('button', { name: 'Salvar salário' }))

    await waitFor(() => expect(updateSettings).toHaveBeenCalled())
    expect(updateSettings.mock.calls[0][0]).toMatchObject({ emergencyReserve: 0 })
  })

  it('opens on the reserve field when asked to (shortcut from the summary, BUG-02)', async () => {
    const user = userEvent.setup()
    render(
      <IncomeSettingsDialog focus="reserve">
        <button type="button">Informar reserva</button>
      </IncomeSettingsDialog>,
    )
    await user.click(screen.getByRole('button', { name: 'Informar reserva' }))
    await waitFor(() =>
      expect(screen.getByLabelText('Reserva de emergência no início do mês')).toHaveFocus(),
    )
  })

  it('lists every receipt and bill of the month, paid or not', async () => {
    const flow = {
      openingBalance: 992300,
      receipts: [
        { id: 's', date: '2026-12-31', type: 'salary' as const, label: 'Salário', amount: 604700 },
      ],
      receiptsTotal: 604700,
      result: 0,
      closingBalance: 0,
      lowestBalance: 0,
      lowestBalanceDate: null,
      reserveOpening: null,
      reserveClosing: null,
      reserveUsed: 0,
      reserveWithdrawals: [],
      reserveDepletedOn: null,
      reserveDeposit: null,
      reserveRetained: null,
      reserveYield: 0,
    }
    const salary = {
      gross: 0,
      inss: 0,
      irrf: 0,
      deductions: 0,
      net: 0,
      workedDays: 30,
      payDate: '2026-12-31',
    }
    monthFlow = {
      isPending: false,
      isError: false,
      data: {
        month: 11,
        year: 2026,
        bills: [
          { id: 'nu', date: '2026-12-02', type: 'card', label: 'nubank', amount: 642469 },
          { id: 'casa', date: '2026-12-07', type: 'fixed', label: 'Financiamento', amount: 210126 },
        ],
        billsTotal: 852595,
        hasEstimated: false,
        salary,
        salaryWithoutExtras: salary,
        withExtras: flow,
        withoutExtras: flow,
      },
    }
    await openAndFill()
    const list = screen.getByRole('region', { name: /Entradas e saídas de/ })
    expect(
      within(list)
        .getAllByRole('listitem')
        .map(li => li.textContent),
    ).toEqual([
      expect.stringMatching(/02\/12Fatura nubank- R\$\s6\.424,69/),
      expect.stringMatching(/07\/12Financiamento- R\$\s2\.101,26/),
      expect.stringMatching(/31\/12Salário\+ R\$\s6\.047,00/),
    ])
  })

  it('does not re-date the reserve when it did not change', async () => {
    income = makeIncome({ emergencyReserve: 300000 })
    const user = await openAndFill()
    await user.click(screen.getByRole('button', { name: 'Salvar salário' }))

    await waitFor(() => expect(updateSettings).toHaveBeenCalled())
    expect(updateSettings.mock.calls[0][0]).not.toHaveProperty('emergencyReserve')
  })
})

describe('IncomeSettingsDialog - surplus to the reserve and yield', () => {
  beforeEach(() => {
    updateSettings.mockReset().mockResolvedValue(undefined)
    upsertSalary.mockReset().mockResolvedValue(undefined)
    income = makeIncome()
    monthFlow = { data: null, isPending: false, isError: false }
  })

  const save = (user: ReturnType<typeof userEvent.setup>) =>
    user.click(screen.getByRole('button', { name: 'Salvar salário' }))

  it('shows the option on by default and sends it only when changed', async () => {
    const user = await openAndFill()
    const option = screen.getByRole('switch', { name: 'Guardar a sobra na reserva' })
    expect(option).toBeChecked()

    await user.click(option)
    await save(user)
    await waitFor(() => expect(updateSettings).toHaveBeenCalled())
    expect(updateSettings.mock.calls[0][0]).toMatchObject({ saveSurplus: false })
  })

  it('sends the CDI rates in hundredths of a percent', async () => {
    const user = await openAndFill()
    await user.type(screen.getByLabelText('CDI ao ano (%)'), '1490')
    await user.type(screen.getByLabelText('Rende do CDI (%)'), '10000')
    expect(screen.getByLabelText('CDI ao ano (%)')).toHaveValue('14,90')
    await save(user)

    await waitFor(() => expect(updateSettings).toHaveBeenCalled())
    expect(updateSettings.mock.calls[0][0]).toMatchObject({
      cdiAnnualRate: 1490,
      cdiPercentage: 10000,
    })
  })

  it('clears both rates with null', async () => {
    income = makeIncome({ cdiAnnualRate: 1490, cdiPercentage: 10000 })
    const user = await openAndFill()
    expect(screen.getByLabelText('CDI ao ano (%)')).toHaveValue('14,90')
    expect(screen.getByLabelText('Rende do CDI (%)')).toHaveValue('100,00')
    await user.clear(screen.getByLabelText('CDI ao ano (%)'))
    await user.clear(screen.getByLabelText('Rende do CDI (%)'))
    await save(user)

    await waitFor(() => expect(updateSettings).toHaveBeenCalled())
    expect(updateSettings.mock.calls[0][0]).toMatchObject({
      cdiAnnualRate: null,
      cdiPercentage: null,
    })
  })

  it('leaves untouched settings out of the request', async () => {
    income = makeIncome({ saveSurplus: false, cdiAnnualRate: 1490, cdiPercentage: 10000 })
    const user = await openAndFill()
    await save(user)

    await waitFor(() => expect(updateSettings).toHaveBeenCalled())
    const patch = updateSettings.mock.calls[0][0]
    expect(patch).not.toHaveProperty('saveSurplus')
    expect(patch).not.toHaveProperty('cdiAnnualRate')
    expect(patch).not.toHaveProperty('cdiPercentage')
  })

  it('asks for both rates and does not save only one', async () => {
    const user = await openAndFill()
    await user.type(screen.getByLabelText('CDI ao ano (%)'), '1490')
    await save(user)

    expect(
      await screen.findByText(
        'Informe o CDI e quanto a reserva rende dele, ou deixe os dois vazios',
      ),
    ).toBeInTheDocument()
    // Only the missing field is flagged, and it points to the error message
    const share = screen.getByLabelText('Rende do CDI (%)')
    expect(share).toHaveAttribute('aria-invalid', 'true')
    expect(share).toHaveAccessibleDescription(/Informe o CDI e quanto a reserva rende dele/)
    expect(screen.getByLabelText('CDI ao ano (%)')).toHaveAttribute('aria-invalid', 'false')
    // Focus goes to the field to fix
    expect(share).toHaveFocus()
    expect(updateSettings).not.toHaveBeenCalled()
  })

  it.each([
    ['000', '10000', 'CDI ao ano deve ficar entre 0,01% e 100%'],
    ['15000', '10000', 'CDI ao ano deve ficar entre 0,01% e 100%'],
    ['1490', '150000', 'Rende do CDI deve ficar entre 0,01% e 1000%'],
  ])('blocks rates out of range (%s / %s)', async (cdi, share, message) => {
    const user = await openAndFill()
    await user.type(screen.getByLabelText('CDI ao ano (%)'), cdi)
    await user.type(screen.getByLabelText('Rende do CDI (%)'), share)
    await save(user)

    expect(await screen.findByText(message)).toBeInTheDocument()
    expect(updateSettings).not.toHaveBeenCalled()
  })

  it('describes the surplus option to screen readers', async () => {
    await openAndFill()
    expect(
      screen.getByRole('switch', { name: 'Guardar a sobra na reserva' }),
    ).toHaveAccessibleDescription(
      'No dia do salário, o que sobrou e não vai ser preciso até o próximo salário vai pra reserva.',
    )
  })

  it('opens on the CDI field when asked to (shortcut from the summary)', async () => {
    const user = userEvent.setup()
    render(
      <IncomeSettingsDialog focus="cdi">
        <button type="button">Informar CDI</button>
      </IncomeSettingsDialog>,
    )
    await user.click(screen.getByRole('button', { name: 'Informar CDI' }))
    await waitFor(() => expect(screen.getByLabelText('CDI ao ano (%)')).toHaveFocus())
  })
})
