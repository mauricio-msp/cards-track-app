// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'

import type {
  FixedExpenseSummary,
  MemberFixedExpenseItem,
} from '@/features/fixed-expenses/api/schemas'

import { FixedExpenseSummaryCard } from './fixed-expense-summary-card'
import { MemberFixedExpenseCard } from './member-fixed-expense-card'

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children, ...props }: { children?: ReactNode; 'aria-label'?: string }) => (
    <a href="/fixed-expenses" aria-label={props['aria-label']}>
      {children}
    </a>
  ),
}))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

function withQuery(ui: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>)
}

const summary = (overrides: Partial<FixedExpenseSummary> = {}): FixedExpenseSummary => ({
  id: 'e1',
  name: 'Energia',
  kind: 'recurring',
  variableAmount: true,
  endedOn: null,
  memberId: 'm1',
  memberName: 'Ana',
  dueDay: 8,
  firstDueDate: '2026-12-08',
  installmentsCount: null,
  createdAt: '2026-12-04T00:00:00Z',
  paidCount: 0,
  paidAmount: 0,
  remainingAmount: 300000,
  hasEstimatedRemaining: true,
  nextInstallment: { number: 1, dueDate: '2026-12-08', amount: 25000, isEstimated: true },
  ...overrides,
})

describe('FixedExpenseSummaryCard', () => {
  // Regression BUG-04: the api sums the next 12 unpaid bills; the label says so
  it('labels the recurring total as the next 12 bills, flagged when estimated', () => {
    withQuery(<FixedExpenseSummaryCard expense={summary()} />)
    expect(screen.getByText('Próximas 12 contas (estimado)')).toBeInTheDocument()
    expect(screen.queryByText(/Próximos 12 meses/)).not.toBeInTheDocument()
  })

  it('keeps "Saldo restante" for installment expenses', () => {
    withQuery(
      <FixedExpenseSummaryCard
        expense={summary({
          kind: 'installment',
          variableAmount: false,
          installmentsCount: 10,
          hasEstimatedRemaining: false,
        })}
      />,
    )
    expect(screen.getByText('Saldo restante')).toBeInTheDocument()
  })
})

const item = (overrides: Partial<MemberFixedExpenseItem> = {}): MemberFixedExpenseItem => ({
  fixedExpenseId: 'e1',
  name: 'Energia',
  kind: 'recurring',
  variableAmount: true,
  installmentsCount: null,
  installment: {
    number: 2,
    dueDate: '2099-01-08',
    amount: 27333,
    isEstimated: true,
    paidAt: null,
  },
  ...overrides,
})

describe('MemberFixedExpenseCard', () => {
  // Regression BUG-02: recurring bills have no installments
  it('shows a recurring bill as the month bill', () => {
    withQuery(<MemberFixedExpenseCard item={item()} />)
    expect(screen.getByText('Conta do mês')).toBeInTheDocument()
    expect(screen.queryByText('Parcela do mês')).not.toBeInTheDocument()
    expect(screen.getByRole('switch', { name: 'Conta de Energia: Pendente' })).toBeInTheDocument()
  })

  it('keeps the installment wording for financing', () => {
    withQuery(
      <MemberFixedExpenseCard
        item={item({
          name: 'Carro',
          kind: 'installment',
          variableAmount: false,
          installmentsCount: 10,
        })}
      />,
    )
    expect(screen.getByText('Parcela do mês')).toBeInTheDocument()
    expect(screen.getByRole('switch', { name: 'Parcela 2 de Carro: Pendente' })).toBeInTheDocument()
  })
})
