// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react'
import type { ReactElement } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { ReserveRule } from '@/features/projection/api/schemas'
import type { ProjectionSummary } from '@/features/projection/lib/scenario'
import { useHideValuesStore } from '@/hooks/store/use-hide-values-store'

import { ProjectionSummaryCards } from './projection-summary'

const dialogProps = vi.fn()
vi.mock('@/features/projection/components/income-settings-dialog', () => ({
  IncomeSettingsDialog: ({ children, focus }: { children: ReactElement; focus?: string }) => {
    dialogProps({ focus })
    return children
  },
}))

const summary = (overrides: Partial<ProjectionSummary> = {}): ProjectionSummary => ({
  netSalary: 400000,
  extrasTotal: 0,
  reserveUsedTotal: 120000,
  reserveMonths: 1,
  reserveFinal: 380000,
  reserveDepletedOn: null,
  uncoveredTotal: 0,
  finalBalance: 400000,
  depositTotal: 0,
  depositMonths: 0,
  yieldTotal: 0,
  ...overrides,
})

// Surplus on, no CDI informed: the state of a user who has not touched the new settings
const RULE: ReserveRule = {
  simulated: true,
  saveSurplus: true,
  cdiAnnualRate: null,
  cdiPercentage: null,
}

const card = (title: string) => screen.getByText(title).closest('[data-slot="card"]') as HTMLElement

describe('ProjectionSummaryCards', () => {
  afterEach(() => useHideValuesStore.setState({ hideValues: false }))

  it('replaces "Maior aperto" with what came from the reserve in the period', () => {
    render(
      <ProjectionSummaryCards
        summary={summary()}
        extrasCounted
        reserveTrackedFrom={null}
        reserveRule={RULE}
      />,
    )
    expect(screen.queryByText('Maior aperto')).not.toBeInTheDocument()
    const reserve = card('Da reserva no período')
    expect(reserve).toHaveTextContent(/1\.200,00/)
    expect(reserve).toHaveTextContent('Retirada em 1 mês')
  })

  it('shows what is left of the reserve', () => {
    render(
      <ProjectionSummaryCards
        summary={summary()}
        extrasCounted
        reserveTrackedFrom={null}
        reserveRule={RULE}
      />,
    )
    const reserve = card('Reserva no fim do período')
    expect(reserve).toHaveTextContent(/3\.800,00/)
    expect(card('Saldo no fim do período')).toHaveTextContent('Em conta após o último mês')
    expect(screen.queryByText(/Faltaria dinheiro/)).not.toBeInTheDocument()
  })

  it('says when nothing came from the reserve, and counts months in the plural', () => {
    const { rerender } = render(
      <ProjectionSummaryCards
        summary={summary({ reserveUsedTotal: 0, reserveMonths: 0 })}
        extrasCounted
        reserveTrackedFrom={null}
        reserveRule={RULE}
      />,
    )
    expect(card('Da reserva no período')).toHaveTextContent('Nada sai da reserva')
    rerender(
      <ProjectionSummaryCards
        summary={summary({ reserveMonths: 3 })}
        extrasCounted
        reserveTrackedFrom={null}
        reserveRule={RULE}
      />,
    )
    expect(card('Da reserva no período')).toHaveTextContent('Retirada em 3 meses')
  })

  it('shows the reserve ran out even when everything was covered', () => {
    render(
      <ProjectionSummaryCards
        summary={summary({ reserveFinal: 0, reserveDepletedOn: '2027-03-05' })}
        extrasCounted
        reserveTrackedFrom={null}
        reserveRule={RULE}
      />,
    )
    const reserve = card('Reserva no fim do período')
    expect(reserve).toHaveTextContent('Acaba em 05/03/2027')
    expect(reserve).toHaveTextContent('Sem saldo para cobrir novas faltas')
  })

  it('shows when the reserve runs out and the uncovered shortfall', () => {
    render(
      <ProjectionSummaryCards
        summary={summary({
          reserveFinal: 0,
          reserveDepletedOn: '2027-03-05',
          uncoveredTotal: 30000,
          finalBalance: -30000,
        })}
        extrasCounted
        reserveTrackedFrom={null}
        reserveRule={RULE}
      />,
    )
    const reserve = card('Reserva no fim do período')
    expect(reserve).toHaveTextContent('Acaba em 05/03/2027')
    expect(reserve).toHaveTextContent(/300,00 de falta descoberta/)
    expect(card('Saldo no fim do período')).toHaveTextContent('falta descoberta')
  })

  it('treats a reserve informed as zero with uncovered shortfall as exhausted', () => {
    render(
      <ProjectionSummaryCards
        summary={summary({ reserveFinal: 0, uncoveredTotal: 30000, reserveUsedTotal: 0 })}
        extrasCounted
        reserveTrackedFrom={null}
        reserveRule={RULE}
      />,
    )
    expect(card('Reserva no fim do período')).toHaveTextContent('Esgotada')
  })

  it('offers to inform the reserve when it is not tracked, opening on the reserve field', () => {
    render(
      <ProjectionSummaryCards
        summary={summary({ reserveFinal: null })}
        extrasCounted
        reserveTrackedFrom={null}
        reserveRule={RULE}
      />,
    )
    expect(screen.getByRole('button', { name: 'Informar reserva' })).toBeInTheDocument()
    expect(dialogProps).toHaveBeenCalledWith({ focus: 'reserve' })
  })

  it('does not ask to inform a reserve already informed, before its date (BUG-01)', () => {
    render(
      <ProjectionSummaryCards
        summary={summary({ reserveFinal: null })}
        extrasCounted
        reserveTrackedFrom="2026-12-08"
        reserveRule={RULE}
      />,
    )
    const reserve = card('Reserva no fim do período')
    expect(reserve).toHaveTextContent('Acompanhada a partir de 08/12/2026')
    expect(screen.queryByRole('button', { name: 'Informar reserva' })).not.toBeInTheDocument()
  })

  it('masks the reserve amounts when values are hidden', () => {
    useHideValuesStore.setState({ hideValues: true })
    render(
      <ProjectionSummaryCards
        summary={summary()}
        extrasCounted
        reserveTrackedFrom={null}
        reserveRule={RULE}
      />,
    )
    expect(card('Reserva no fim do período')).toHaveTextContent('****')
    expect(card('Da reserva no período')).toHaveTextContent('****')
  })
})

describe('ProjectionSummaryCards - surplus and yield (PRD sobra-salario-reserva-rendimento)', () => {
  afterEach(() => useHideValuesStore.setState({ hideValues: false }))

  const renderCards = (
    overrides: Partial<ProjectionSummary> = {},
    rule: Partial<ReserveRule> = {},
  ) =>
    render(
      <ProjectionSummaryCards
        summary={summary(overrides)}
        extrasCounted
        reserveTrackedFrom="2026-12-01"
        reserveRule={{ ...RULE, ...rule }}
      />,
    )

  it('shows what was saved and in how many months', () => {
    renderCards({ depositTotal: 80000, depositMonths: 1 })
    const saved = card('Guardado no período')
    expect(saved).toHaveTextContent(/800,00/)
    expect(saved).toHaveTextContent('Sobra do salário em 1 mês')
  })

  it('says when nothing is left on salary day', () => {
    renderCards()
    expect(card('Guardado no período')).toHaveTextContent('Nada sobra no dia do salário')
  })

  it('says the surplus stays in the account when the option is off', () => {
    renderCards({}, { saveSurplus: false })
    expect(card('Guardado no período')).toHaveTextContent('Sobra fica na conta')
  })

  it('shows the yield with the CDI share used', () => {
    renderCards(
      { yieldTotal: 5821, reserveFinal: 585821 },
      { cdiAnnualRate: 1490, cdiPercentage: 10000 },
    )
    const yieldCard = card('Rendimento no período')
    expect(yieldCard).toHaveTextContent(/58,21/)
    expect(yieldCard).toHaveTextContent('100% do CDI (14,9% a.a.)')
    expect(card('Reserva no fim do período')).toHaveTextContent(/5\.858,21/)
  })

  it('offers to inform the CDI when no rate is set', () => {
    dialogProps.mockClear()
    renderCards()
    expect(card('Rendimento no período')).toHaveTextContent('Informe o CDI para a reserva render')
    expect(screen.getByRole('button', { name: 'Informar CDI' })).toBeInTheDocument()
    expect(dialogProps).toHaveBeenCalledWith({ focus: 'cdi' })
  })

  it('asks for the reserve balance when the CDI is set but the reserve is not tracked', () => {
    renderCards({ reserveFinal: null }, { cdiAnnualRate: 1490, cdiPercentage: 10000 })
    expect(card('Rendimento no período')).toHaveTextContent(
      'Informe o saldo da reserva para calcular',
    )
  })

  it('does not present deposits or yield as active before the reserve month', () => {
    renderCards({}, { simulated: false, cdiAnnualRate: 1490, cdiPercentage: 10000 })
    expect(card('Guardado no período')).toHaveTextContent('Período anterior ao mês da reserva')
    expect(card('Rendimento no período')).toHaveTextContent('Período anterior ao mês da reserva')
    expect(screen.queryByRole('button', { name: 'Informar CDI' })).not.toBeInTheDocument()
  })

  it('hides the yield and the rate in "hide values" mode', () => {
    useHideValuesStore.setState({ hideValues: true })
    renderCards(
      { yieldTotal: 5821, depositTotal: 80000, depositMonths: 1 },
      { cdiAnnualRate: 1490, cdiPercentage: 10000 },
    )
    // Values stay for screen readers only (sr-only); the visible text is the placeholder
    expect(within(card('Rendimento no período')).getAllByText('****')).toHaveLength(1)
    expect(within(card('Rendimento no período')).getByText('**')).toBeInTheDocument()
    expect(within(card('Guardado no período')).getByText('****')).toBeInTheDocument()
  })
})
