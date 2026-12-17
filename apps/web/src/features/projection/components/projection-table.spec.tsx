// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { ReserveRule } from '@/features/projection/api/schemas'
import type { ScenarioMonth } from '@/features/projection/lib/scenario'
import { useHideValuesStore } from '@/hooks/store/use-hide-values-store'

import { ProjectionTable } from './projection-table'

// Acceptance case: 500 in the account, 1.700 of bills on day 5, salary of 4.000 later
const month = (overrides: Partial<ScenarioMonth> = {}): ScenarioMonth => ({
  month: 0,
  year: 2027,
  openingBalance: 50000,
  receipts: [],
  receiptsTotal: 400000,
  extrasTotal: 0,
  bills: [],
  billsTotal: 170000,
  result: 230000,
  closingBalance: 400000,
  lowestBalance: 0,
  lowestBalanceDate: '2027-01-05',
  hasEstimated: false,
  reserveOpening: 500000,
  reserveClosing: 380000,
  reserveUsed: 120000,
  reserveWithdrawals: [{ eventId: 'f1', date: '2027-01-05', amount: 120000 }],
  reserveDepletedOn: null,
  uncovered: 0,
  reserveDeposit: null,
  reserveRetained: null,
  reserveYield: 0,
  ...overrides,
})

const RULE: ReserveRule = {
  simulated: true,
  saveSurplus: true,
  cdiAnnualRate: null,
  cdiPercentage: null,
}

const renderTable = (
  months: ScenarioMonth[],
  reserveTrackedFrom: string | null = null,
  reserveRule: ReserveRule = RULE,
) =>
  render(
    <ProjectionTable
      months={months}
      onSelect={vi.fn()}
      reserveTrackedFrom={reserveTrackedFrom}
      reserveRule={reserveRule}
    />,
  )

const row = () => screen.getAllByRole('row')[1]

describe('ProjectionTable', () => {
  afterEach(() => useHideValuesStore.setState({ hideValues: false }))

  it('shows what came from the reserve and what is left, without "Menor saldo"', () => {
    renderTable([month()])
    const headers = screen.getAllByRole('columnheader').map(h => h.textContent)
    expect(headers).toEqual(expect.arrayContaining(['Da reserva', 'Reserva', 'Saldo final']))
    expect(headers).not.toContain('Menor saldo')

    const cells = within(row()).getAllByRole('cell')
    const at = (header: string) => cells[headers.indexOf(header)]
    expect(at('Da reserva')).toHaveTextContent(/1\.200,00/)
    expect(at('Da reserva')).toHaveTextContent('em 05/01')
    expect(at('Reserva')).toHaveTextContent(/3\.800,00/)
    expect(at('Saldo final')).toHaveTextContent(/4\.000,00/)
    expect(at('Saldo final')).not.toHaveTextContent('falta descoberta')
  })

  it('flags a negative final balance as uncovered shortfall, in text', () => {
    renderTable([
      month({
        reserveClosing: 0,
        reserveDepletedOn: '2027-01-05',
        closingBalance: -30000,
        lowestBalance: -30000,
        lowestBalanceDate: '2027-01-05',
        uncovered: -30000,
      }),
    ])
    expect(within(row()).getByText('falta descoberta')).toBeInTheDocument()
    expect(within(row()).getByText('esgotada')).toBeInTheDocument()
  })

  it('flags a shortfall the salary paid later in the month, on the first uncovered bill', () => {
    // 500 in the account, bill of 1.700 on 05/01, only 1.000 left in the reserve: 200 uncovered
    renderTable([
      month({
        bills: [{ id: 'f1', date: '2027-01-05', type: 'fixed', label: 'Contas', amount: 170000 }],
        reserveOpening: 100000,
        reserveClosing: 0,
        reserveUsed: 100000,
        reserveWithdrawals: [{ eventId: 'f1', date: '2027-01-05', amount: 100000 }],
        reserveDepletedOn: '2027-01-05',
        lowestBalance: -20000,
        lowestBalanceDate: '2027-01-05',
        closingBalance: 380000,
      }),
    ])
    expect(within(row()).getByText(/falta descoberta em 05\/01/)).toBeInTheDocument()
    expect(within(row()).getByText('esgotada')).toBeInTheDocument()
  })

  it('marks the reserve as exhausted even when it covered everything', () => {
    renderTable([month({ reserveClosing: 0, reserveDepletedOn: '2027-01-05' })])
    expect(within(row()).getByText('esgotada')).toBeInTheDocument()
    expect(within(row()).queryByText(/falta descoberta/)).not.toBeInTheDocument()
  })

  it('omits the reserve column and explains it when the reserve is not informed', () => {
    renderTable([month({ reserveOpening: null, reserveClosing: null })])
    const headers = screen.getAllByRole('columnheader').map(h => h.textContent)
    expect(headers).toContain('Da reserva')
    expect(headers).not.toContain('Reserva')
    expect(screen.getByText(/Informe o saldo dela em "Configurar renda"/)).toBeInTheDocument()
  })

  it('explains that an informed reserve is only tracked from its date (BUG-01)', () => {
    renderTable([month({ reserveOpening: null, reserveClosing: null })], '2026-12-08')
    expect(screen.getByText(/só é acompanhado a partir de 08\/12\/2026/)).toBeInTheDocument()
    expect(screen.queryByText(/Informe o saldo dela/)).not.toBeInTheDocument()
  })

  it('shows "-" when nothing came from the reserve', () => {
    renderTable([month({ reserveUsed: 0, reserveWithdrawals: [], reserveClosing: 500000 })])
    const headers = screen.getAllByRole('columnheader').map(h => h.textContent)
    expect(within(row()).getAllByRole('cell')[headers.indexOf('Da reserva')]).toHaveTextContent(
      /^-$/,
    )
  })

  it('masks the reserve amounts when values are hidden', () => {
    useHideValuesStore.setState({ hideValues: true })
    renderTable([month()])
    const headers = screen.getAllByRole('columnheader').map(h => h.textContent)
    const cell = within(row()).getAllByRole('cell')[headers.indexOf('Reserva')]
    expect(within(cell).getByText('****')).toBeInTheDocument()
  })
})

describe('ProjectionTable - surplus and yield (PRD sobra-salario-reserva-rendimento)', () => {
  afterEach(() => useHideValuesStore.setState({ hideValues: false }))

  const WITH_CDI: ReserveRule = { ...RULE, cdiAnnualRate: 1490, cdiPercentage: 10000 }
  // Acceptance case: 800 to the reserve on day 30, yield 58,21, reserve 5.858,21
  const acceptance = month({
    month: 11,
    year: 2026,
    reserveUsed: 0,
    reserveWithdrawals: [],
    reserveClosing: 585821,
    reserveDeposit: { date: '2026-12-30', amount: 80000 },
    reserveYield: 5821,
  })
  const headers = () => screen.getAllByRole('columnheader').map(h => h.textContent)

  it('shows the surplus sent, the yield and the reserve of the acceptance case', () => {
    renderTable([acceptance], '2026-12-01', WITH_CDI)
    expect(headers()).toEqual(
      expect.arrayContaining(['Da reserva', 'Pra reserva', 'Rendimento', 'Reserva']),
    )
    const cells = within(row()).getAllByRole('cell')
    const at = (name: string) => cells[headers().indexOf(name)]
    expect(at('Pra reserva')).toHaveTextContent(/800,00/)
    expect(at('Pra reserva')).toHaveTextContent('em 30/12')
    expect(at('Rendimento')).toHaveTextContent(/58,21/)
    expect(at('Reserva')).toHaveTextContent(/5\.858,21/)
  })

  it('shows "-" in a month with nothing sent and no yield', () => {
    renderTable([month({ reserveDeposit: null, reserveYield: 0 })], '2026-12-01', WITH_CDI)
    const cells = within(row()).getAllByRole('cell')
    expect(cells[headers().indexOf('Pra reserva')]).toHaveTextContent('-')
    expect(cells[headers().indexOf('Rendimento')]).toHaveTextContent('-')
  })

  it('hides the yield column without CDI or without a tracked reserve', () => {
    const { unmount } = renderTable([acceptance], '2026-12-01', RULE)
    expect(headers()).not.toContain('Rendimento')
    unmount()
    renderTable([month({ reserveOpening: null, reserveClosing: null })], null, WITH_CDI)
    expect(headers()).not.toContain('Rendimento')
  })

  it('hides the surplus column when the option is off or the period is not simulated', () => {
    const { unmount } = renderTable([acceptance], '2026-12-01', { ...WITH_CDI, saveSurplus: false })
    expect(headers()).not.toContain('Pra reserva')
    unmount()
    renderTable([acceptance], '2026-12-01', { ...WITH_CDI, simulated: false })
    expect(headers()).not.toContain('Pra reserva')
  })

  it('hides the new values in "hide values" mode', () => {
    useHideValuesStore.setState({ hideValues: true })
    renderTable([acceptance], '2026-12-01', WITH_CDI)
    const cells = within(row()).getAllByRole('cell')
    const names = screen.getAllByRole('columnheader').map(h => h.textContent)
    expect(within(cells[names.indexOf('Pra reserva')]).getByText('****')).toBeInTheDocument()
    expect(within(cells[names.indexOf('Rendimento')]).getByText('****')).toBeInTheDocument()
  })
})

describe('ProjectionTable - what stayed in the account (PRD reserva-sobra-sem-uso)', () => {
  afterEach(() => useHideValuesStore.setState({ hideValues: false }))

  // Case A: 7.000 to the reserve, 2.000 kept for January
  const caseA = month({
    month: 11,
    year: 2026,
    reserveDeposit: { date: '2026-12-30', amount: 700000 },
    reserveRetained: { date: '2026-12-30', amount: 200000, shortfallDate: '2027-01-10' },
  })
  const headers = () => screen.getAllByRole('columnheader').map(h => h.textContent)
  const cellOf = (name: string) => within(row()).getAllByRole('cell')[headers().indexOf(name)]

  it('shows what stayed in the account and the month it covers, after "Pra reserva"', () => {
    renderTable([caseA], '2026-12-01')
    const names = headers()
    expect(names.indexOf('Ficou na conta')).toBe(names.indexOf('Pra reserva') + 1)
    expect(cellOf('Ficou na conta')).toHaveTextContent(/2\.000,00/)
    expect(cellOf('Ficou na conta')).toHaveTextContent('pra janeiro')
    expect(cellOf('Pra reserva')).toHaveTextContent(/7\.000,00/)
  })

  it('shows "-" when nothing stayed in the account', () => {
    renderTable([month({ reserveRetained: null })], '2026-12-01')
    expect(cellOf('Ficou na conta')).toHaveTextContent(/^-$/)
  })

  it('hides the column when the surplus option is off', () => {
    renderTable([caseA], '2026-12-01', { ...RULE, saveSurplus: false })
    expect(headers()).not.toContain('Ficou na conta')
  })

  it('masks the amount in "hide values" mode', () => {
    useHideValuesStore.setState({ hideValues: true })
    renderTable([caseA], '2026-12-01')
    expect(within(cellOf('Ficou na conta')).getByText('****')).toBeInTheDocument()
  })
})
