// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { createFixedExpense } from '@/features/fixed-expenses/api/mutations'

import { CreateFixedExpenseDialog } from './create-fixed-expense-dialog'

vi.mock('@/features/member/hooks', () => ({
  useMembers: () => ({ data: { members: [{ id: 'm1', name: 'Ana' }] } }),
}))
vi.mock('@/features/fixed-expenses/api/mutations', async importOriginal => ({
  ...(await importOriginal<typeof import('@/features/fixed-expenses/api/mutations')>()),
  createFixedExpense: vi.fn(),
}))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

function renderDialog() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <CreateFixedExpenseDialog>
        <button type="button">Nova</button>
      </CreateFixedExpenseDialog>
    </QueryClientProvider>,
  )
  return userEvent.setup()
}

describe('CreateFixedExpenseDialog', () => {
  it('shows only the three types until one is chosen', async () => {
    const user = renderDialog()
    await user.click(screen.getByRole('button', { name: 'Nova' }))

    const group = await screen.findByRole('radiogroup', { name: 'Tipo' })
    expect(group).toBeInTheDocument()
    expect(screen.getAllByRole('radio')).toHaveLength(3)
    expect(screen.getAllByRole('radio').every(radio => !radio.hasAttribute('data-checked'))).toBe(
      true,
    )
    expect(screen.queryByLabelText('Nome')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Dia do vencimento')).not.toBeInTheDocument()
    expect(screen.queryByLabelText(/^Valor/)).not.toBeInTheDocument()
  })

  it('asks for the type when submitting without one', async () => {
    const user = renderDialog()
    await user.click(screen.getByRole('button', { name: 'Nova' }))
    await user.click(await screen.findByRole('button', { name: 'Criar despesa' }))

    expect(await screen.findByText('Escolha o tipo de despesa')).toBeInTheDocument()
    expect(createFixedExpense).not.toHaveBeenCalled()
  })

  it('variable type shows the approximate value field and no installments', async () => {
    const user = renderDialog()
    await user.click(screen.getByRole('button', { name: 'Nova' }))
    await user.click(await screen.findByText('Recorrente - valor variável'))

    expect(screen.getByLabelText('Nome')).toBeInTheDocument()
    expect(screen.getByLabelText('Valor aproximado')).toBeInTheDocument()
    expect(screen.queryByLabelText('Total de parcelas')).not.toBeInTheDocument()
    // Power never falls on a fixed day: a plain date instead of "vence todo dia"
    expect(screen.getByLabelText('Data da próxima conta')).toBeInTheDocument()
    expect(screen.queryByLabelText('Dia do vencimento')).not.toBeInTheDocument()
    expect(screen.queryByText(/todo dia/)).not.toBeInTheDocument()
  })

  it('arrow keys move between the type cards', async () => {
    const user = renderDialog()
    await user.click(screen.getByRole('button', { name: 'Nova' }))
    await user.click(await screen.findByText('Parcelada'))
    expect(screen.getByLabelText('Total de parcelas')).toBeInTheDocument()

    await user.keyboard('{ArrowDown}')
    expect(screen.queryByLabelText('Total de parcelas')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Valor mensal')).toBeInTheDocument()
  })
})
