// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import type { ComponentProps } from 'react'
import { describe, expect, it, vi } from 'vitest'

import { FixedExpenseSchedule } from './fixed-expense-schedule'

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

// Far future dates: no row is overdue regardless of when the suite runs
const confirmed = {
  number: 1,
  dueDate: '2099-02-10',
  amount: 23000,
  isEstimated: false,
  paidAt: null,
}
const estimated = {
  number: 2,
  dueDate: '2099-03-08',
  amount: 27333,
  isEstimated: true,
  paidAt: null,
}

function renderSchedule(props: Partial<ComponentProps<typeof FixedExpenseSchedule>> = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <FixedExpenseSchedule
        fixedExpenseId="e1"
        name="Energia"
        recurring
        variableAmount
        installments={[confirmed, estimated]}
        {...props}
      />
    </QueryClientProvider>,
  )
}

function row(month: string) {
  return screen.getByRole('row', { name: new RegExp(`^${month}`) })
}

describe('FixedExpenseSchedule', () => {
  // Regression BUG-01 (RF-26): estimated months of a variable bill show the date as a forecast
  it('marks the due date of estimated variable months as forecast', () => {
    renderSchedule()

    expect(within(row('Mar/99')).getByText('Prevista')).toBeInTheDocument()
    expect(within(row('Fev/99')).queryByText('Prevista')).not.toBeInTheDocument()
  })

  it('does not mark dates as forecast on fixed-amount or installment expenses', () => {
    renderSchedule({ variableAmount: false })
    expect(screen.queryByText('Prevista')).not.toBeInTheDocument()
  })

  // Regression BUG-02: variable bills are "contas" averaged over 3 months, not "parcelas"
  it('describes variable bills as monthly bills estimated by the 3-month average', () => {
    renderSchedule()

    expect(screen.getByRole('table')).toHaveAccessibleName(/média dos últimos 3 meses confirmados/)
    expect(screen.getByRole('button', { name: 'Editar valor da conta de Mar/99' })).toBeVisible()
    expect(screen.getByRole('switch', { name: 'Conta de Mar/99: Pendente' })).toBeInTheDocument()
  })

  it('keeps installment wording for financing', () => {
    renderSchedule({ recurring: false, variableAmount: false })

    expect(screen.getByRole('table')).toHaveAccessibleName(/último valor conhecido/)
    expect(screen.getByRole('button', { name: 'Editar valor da parcela 2' })).toBeVisible()
    expect(screen.getByRole('switch', { name: 'Parcela 2: Pendente' })).toBeInTheDocument()
  })
})
