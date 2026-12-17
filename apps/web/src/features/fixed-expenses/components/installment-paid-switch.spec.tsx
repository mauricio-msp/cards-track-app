// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ComponentProps } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { updateFixedExpenseInstallment } from '@/features/fixed-expenses/api/mutations'

import { InstallmentPaidSwitch } from './installment-paid-switch'

vi.mock('@/features/fixed-expenses/api/mutations', async importOriginal => ({
  ...(await importOriginal<typeof import('@/features/fixed-expenses/api/mutations')>()),
  updateFixedExpenseInstallment: vi.fn(),
}))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

function renderSwitch(props: Partial<ComponentProps<typeof InstallmentPaidSwitch>> = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <InstallmentPaidSwitch fixedExpenseId="e1" number={4} paid={false} {...props} />
    </QueryClientProvider>,
  )
  return userEvent.setup()
}

describe('InstallmentPaidSwitch', () => {
  beforeEach(() => {
    vi.mocked(updateFixedExpenseInstallment).mockReset().mockResolvedValue(undefined)
  })

  it('names the switch with what is paid, not only its status', () => {
    renderSwitch({ subject: 'Conta de Mar/27' })
    expect(screen.getByRole('switch', { name: 'Conta de Mar/27: Pendente' })).toBeInTheDocument()
  })

  it('pays a known month directly', async () => {
    const user = renderSwitch()
    await user.click(screen.getByRole('switch'))

    await waitFor(() =>
      expect(updateFixedExpenseInstallment).toHaveBeenCalledWith(
        { id: 'e1', number: 4, paid: true },
        expect.anything(),
      ),
    )
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('asks the real amount of an estimated variable bill, prefilled with the estimate', async () => {
    const user = renderSwitch({
      estimated: { name: 'Energia', dueDate: '2027-01-10', amount: 27333 },
    })
    await user.click(screen.getByRole('switch'))

    const input = await screen.findByLabelText('Valor da conta')
    expect(input).toHaveValue('273,33')
    expect(updateFixedExpenseInstallment).not.toHaveBeenCalled()

    await user.clear(input)
    await user.type(input, '29870')
    await user.click(screen.getByRole('button', { name: 'Confirmar e marcar como paga' }))

    await waitFor(() =>
      expect(updateFixedExpenseInstallment).toHaveBeenCalledWith(
        { id: 'e1', number: 4, amount: 29870, paid: true },
        expect.anything(),
      ),
    )
  })

  it('sends the real due date when the bill fell on another day', async () => {
    const user = renderSwitch({
      estimated: { name: 'Energia', dueDate: '2027-01-10', amount: 27333 },
    })
    await user.click(screen.getByRole('switch'))
    await user.click(await screen.findByRole('button', { name: 'Vencimento da conta' }))
    await user.click(await screen.findByRole('button', { name: /14 de janeiro de 2027/i }))
    await user.click(screen.getByRole('button', { name: 'Confirmar e marcar como paga' }))

    await waitFor(() =>
      expect(updateFixedExpenseInstallment).toHaveBeenCalledWith(
        { id: 'e1', number: 4, amount: 27333, dueDate: '2027-01-14', paid: true },
        expect.anything(),
      ),
    )
  })

  it('starts from the new estimate after the month is re-estimated', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const view = (amount: number) => (
      <QueryClientProvider client={client}>
        <InstallmentPaidSwitch
          fixedExpenseId="e1"
          number={4}
          paid={false}
          estimated={{ name: 'Energia', dueDate: '2027-01-10', amount }}
        />
      </QueryClientProvider>
    )
    const { rerender } = render(view(25000))
    rerender(view(27333))

    await userEvent.setup().click(screen.getByRole('switch'))
    expect(await screen.findByLabelText('Valor da conta')).toHaveValue('273,33')
  })

  it('unmarking an estimated bill does not ask the amount', async () => {
    const user = renderSwitch({
      paid: true,
      estimated: { name: 'Energia', dueDate: '2027-01-10', amount: 27333 },
    })
    await user.click(screen.getByRole('switch'))

    await waitFor(() =>
      expect(updateFixedExpenseInstallment).toHaveBeenCalledWith(
        { id: 'e1', number: 4, paid: false },
        expect.anything(),
      ),
    )
    expect(screen.queryByLabelText('Valor da conta')).not.toBeInTheDocument()
  })
})
