// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { updateFixedExpense } from '@/features/fixed-expenses/api/mutations'
import type {
  FixedExpenseInstallment,
  FixedExpenseSummary,
} from '@/features/fixed-expenses/api/schemas'

import { EditFixedExpenseDialog } from './edit-fixed-expense-dialog'

vi.mock('@/features/member/hooks', () => ({
  useMembers: () => ({ data: { members: [{ id: 'm1', name: 'Ana' }] } }),
}))
vi.mock('@/features/fixed-expenses/api/mutations', async importOriginal => ({
  ...(await importOriginal<typeof import('@/features/fixed-expenses/api/mutations')>()),
  updateFixedExpense: vi.fn(),
}))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

const summary = (overrides: Partial<FixedExpenseSummary> = {}): FixedExpenseSummary => ({
  id: 'e1',
  name: 'Energia',
  kind: 'recurring',
  variableAmount: false,
  endedOn: null,
  memberId: 'm1',
  memberName: 'Ana',
  dueDay: 10,
  firstDueDate: '2026-01-10',
  installmentsCount: null,
  createdAt: '2026-01-01T00:00:00Z',
  paidCount: 0,
  paidAmount: 0,
  remainingAmount: 0,
  hasEstimatedRemaining: false,
  nextInstallment: null,
  ...overrides,
})

// Far in the future so they are always after the current month
const future: FixedExpenseInstallment[] = [
  { number: 1, dueDate: '2099-01-10', amount: 25000, isEstimated: false, paidAt: null },
  { number: 2, dueDate: '2099-02-10', amount: 25000, isEstimated: false, paidAt: null },
]

function renderDialog(
  expense: FixedExpenseSummary,
  installments: FixedExpenseInstallment[] = future,
) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <EditFixedExpenseDialog expense={expense} installments={installments}>
        <button type="button">Editar</button>
      </EditFixedExpenseDialog>
    </QueryClientProvider>,
  )
  return userEvent.setup()
}

describe('EditFixedExpenseDialog', () => {
  beforeEach(() => {
    vi.mocked(updateFixedExpense).mockReset().mockResolvedValue(undefined)
  })

  it('switches a fixed recurring bill to variable after confirming the affected months', async () => {
    const user = renderDialog(summary())
    await user.click(screen.getByRole('button', { name: 'Editar' }))
    await user.click(await screen.findByText('Recorrente - valor variável'))
    await user.click(screen.getByRole('button', { name: 'Salvar' }))

    expect(await screen.findByText('Mudar para valor variável?')).toBeInTheDocument()
    expect(screen.getByText(/2 meses futuros passam a ser estimado/)).toBeInTheDocument()
    expect(updateFixedExpense).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Confirmar' }))
    await waitFor(() =>
      expect(updateFixedExpense).toHaveBeenCalledWith(
        { id: 'e1', name: 'Energia', memberId: 'm1', variableAmount: true },
        expect.anything(),
      ),
    )
  })

  it('switches a variable bill back to fixed, counting the estimated months', async () => {
    const user = renderDialog(summary({ variableAmount: true }), [
      { number: 1, dueDate: '2099-01-10', amount: 23000, isEstimated: false, paidAt: null },
      { number: 2, dueDate: '2099-02-10', amount: 23000, isEstimated: true, paidAt: null },
    ])
    await user.click(screen.getByRole('button', { name: 'Editar' }))
    await user.click(await screen.findByText('Recorrente - valor fixo'))
    await user.click(screen.getByRole('button', { name: 'Salvar' }))

    expect(await screen.findByText('Mudar para valor fixo?')).toBeInTheDocument()
    expect(
      screen.getByText(/1 mês estimado passa a usar o último valor confirmado/),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Confirmar' }))
    await waitFor(() =>
      expect(updateFixedExpense).toHaveBeenCalledWith(
        { id: 'e1', name: 'Energia', memberId: 'm1', variableAmount: false },
        expect.anything(),
      ),
    )
  })

  it('saves name changes without confirmation nor variableAmount when the mode is kept', async () => {
    const user = renderDialog(summary())
    await user.click(screen.getByRole('button', { name: 'Editar' }))
    const name = await screen.findByLabelText('Nome')
    await user.clear(name)
    await user.type(name, 'Luz')
    await user.click(screen.getByRole('button', { name: 'Salvar' }))

    await waitFor(() =>
      expect(updateFixedExpense).toHaveBeenCalledWith(
        { id: 'e1', name: 'Luz', memberId: 'm1' },
        expect.anything(),
      ),
    )
    expect(screen.queryByText(/Mudar para valor/)).not.toBeInTheDocument()
  })

  it('does not offer the amount mode for installment expenses', async () => {
    const user = renderDialog(summary({ kind: 'installment', installmentsCount: 12 }))
    await user.click(screen.getByRole('button', { name: 'Editar' }))
    await screen.findByLabelText('Nome')

    expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument()
  })
})
