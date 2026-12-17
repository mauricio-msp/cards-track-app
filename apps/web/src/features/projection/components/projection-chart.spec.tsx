// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { ScenarioMonth } from '@/features/projection/lib/scenario'

import { ProjectionChart } from './projection-chart'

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
  reserveWithdrawals: [],
  reserveDepletedOn: null,
  uncovered: 0,
  reserveDeposit: null,
  reserveRetained: null,
  reserveYield: 0,
  ...overrides,
})

describe('ProjectionChart', () => {
  // Recharts' ResponsiveContainer needs it; jsdom has none (no layout, so no pixel asserts)
  beforeEach(() => {
    // Give the container a size so the chart (and its legend) actually renders
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      width: 800,
      height: 300,
    } as DOMRect)
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    )
  })

  it('describes the reserve series for screen readers', () => {
    render(<ProjectionChart months={[month()]} />)
    const chart = screen.getByRole('img')
    expect(chart).toHaveAccessibleName(/valor retirado da reserva/)
    expect(chart).not.toHaveAccessibleName(/Falta descoberta/)
  })

  it('shows the "Da reserva" series in the legend', async () => {
    const { container } = render(<ProjectionChart months={[month()]} />)
    expect(await screen.findByText('Da reserva')).toBeInTheDocument()
    expect(screen.getByText('Renda')).toBeInTheDocument()
    expect(container.querySelector('.recharts-wrapper')).not.toBeNull()
  })

  it('shows the surplus sent and the reserve balance (PRD sobra-salario-reserva-rendimento)', async () => {
    render(
      <ProjectionChart
        months={[
          month({ reserveDeposit: { date: '2027-01-29', amount: 80000 }, reserveYield: 5821 }),
        ]}
      />,
    )
    expect(await screen.findByText('Pra reserva')).toBeInTheDocument()
    expect(screen.getByText('Reserva')).toBeInTheDocument()
    expect(screen.getByRole('img')).toHaveAccessibleName(
      /valor guardado na reserva, saldo final e saldo da reserva por mês/,
    )
  })

  it('wraps the legend on narrow screens instead of cutting its ends (BUG-01)', async () => {
    render(
      <ProjectionChart
        months={[month({ reserveDeposit: { date: '2027-01-29', amount: 80000 } })]}
      />,
    )
    const legend = (await screen.findByText('Da reserva')).parentElement
    expect(legend).toHaveClass('flex-wrap')
    expect(legend?.children).toHaveLength(6)
    expect(legend).toHaveClass('*:whitespace-nowrap')
  })

  it('has no reserve balance line when the reserve is not tracked, nor a deposit series without deposits', async () => {
    render(<ProjectionChart months={[month({ reserveOpening: null, reserveClosing: null })]} />)
    expect(await screen.findByText('Da reserva')).toBeInTheDocument()
    expect(screen.queryByText('Reserva')).not.toBeInTheDocument()
    expect(screen.queryByText('Pra reserva')).not.toBeInTheDocument()
    expect(screen.getByRole('img')).not.toHaveAccessibleName(/saldo da reserva/)
  })

  it('names the months with an uncovered shortfall', () => {
    render(
      <ProjectionChart
        months={[month(), month({ month: 1, lowestBalance: -30000, closingBalance: -30000 })]}
      />,
    )
    expect(screen.getByRole('img')).toHaveAccessibleName(/Falta descoberta em fev\/27\./i)
  })
})
