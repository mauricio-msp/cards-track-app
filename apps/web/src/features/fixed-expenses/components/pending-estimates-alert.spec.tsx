// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { getPendingEstimates } from '@/features/fixed-expenses/api/get-pending-estimates'
import { updateFixedExpenseInstallment } from '@/features/fixed-expenses/api/mutations'

import { PendingEstimatesAlert } from './pending-estimates-alert'

vi.mock('@/features/fixed-expenses/api/get-pending-estimates', async importOriginal => ({
  ...(await importOriginal<typeof import('@/features/fixed-expenses/api/get-pending-estimates')>()),
  getPendingEstimates: vi.fn(),
}))
vi.mock('@/features/fixed-expenses/api/mutations', async importOriginal => ({
  ...(await importOriginal<typeof import('@/features/fixed-expenses/api/mutations')>()),
  updateFixedExpenseInstallment: vi.fn(),
}))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

const energyJan = {
  fixedExpenseId: 'e1',
  name: 'Energia',
  number: 4,
  dueDate: '2027-01-10',
  amount: 27333,
  isOverdue: false,
}
const waterDec = {
  fixedExpenseId: 'w1',
  name: 'Água',
  number: 2,
  dueDate: '2026-12-01',
  amount: 8000,
  isOverdue: true,
}

function renderAlert() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const result = render(
    <QueryClientProvider client={client}>
      <PendingEstimatesAlert />
    </QueryClientProvider>,
  )
  return { ...result, client, user: userEvent.setup() }
}

describe('PendingEstimatesAlert', () => {
  beforeEach(() => {
    vi.mocked(getPendingEstimates).mockReset()
    vi.mocked(updateFixedExpenseInstallment).mockReset().mockResolvedValue(undefined)
  })

  it('renders nothing without pending estimates', async () => {
    vi.mocked(getPendingEstimates).mockResolvedValue({ items: [] })
    const { container } = renderAlert()
    await waitFor(() => expect(getPendingEstimates).toHaveBeenCalled())
    expect(container).toBeEmptyDOMElement()
  })

  it('renders nothing when the request fails', async () => {
    vi.mocked(getPendingEstimates).mockRejectedValue(new Error('boom'))
    const { container } = renderAlert()
    await waitFor(() => expect(getPendingEstimates).toHaveBeenCalled())
    expect(container).toBeEmptyDOMElement()
  })

  it('lists each estimated bill, flags the overdue ones', async () => {
    vi.mocked(getPendingEstimates).mockResolvedValue({ items: [waterDec, energyJan] })
    renderAlert()

    expect(await screen.findByRole('status')).toHaveTextContent('2 contas com valor ainda estimado')
    const alert = screen.getByRole('region', { name: '2 contas com valor ainda estimado' })
    expect(alert).toHaveTextContent('Energia - janeiro')
    expect(alert).toHaveTextContent('Água - dezembro')
    expect(screen.getAllByText('Vencida')).toHaveLength(1)
  })

  it('informs the real amount without marking as paid, then refreshes the list', async () => {
    vi.mocked(getPendingEstimates).mockResolvedValue({ items: [energyJan] })
    const { user } = renderAlert()

    await user.click(await screen.findByRole('button', { name: /Informar valor de Energia/ }))
    const input = await screen.findByLabelText('Valor da conta')
    expect(input).toHaveValue('273,33')

    vi.mocked(getPendingEstimates).mockResolvedValue({ items: [] })
    await user.clear(input)
    await user.type(input, '29870')
    await user.click(screen.getByRole('button', { name: 'Confirmar valor' }))

    await waitFor(() =>
      expect(updateFixedExpenseInstallment).toHaveBeenCalledWith(
        { id: 'e1', number: 4, amount: 29870 }, // same date: dueDate not sent
        expect.anything(),
      ),
    )
    await waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument())
  })
})
