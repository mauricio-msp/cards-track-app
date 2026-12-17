// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { NuqsTestingAdapter } from 'nuqs/adapters/testing'
import { Suspense } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { Invoice } from '@/features/credit-card/api/get-invoice'
import { getInvoice } from '@/features/credit-card/api/get-invoice'
import {
  closeInvoice,
  getClosePreview,
  reopenInvoice,
} from '@/features/credit-card/api/invoice-closing'

import { InvoiceStatusSummary } from './invoice-status-summary'

vi.mock('@/features/credit-card/api/get-invoice', async importOriginal => ({
  ...(await importOriginal<typeof import('@/features/credit-card/api/get-invoice')>()),
  getInvoice: vi.fn(),
}))
vi.mock('@/features/credit-card/api/invoice-closing', () => ({
  getClosePreview: vi.fn(),
  closeInvoice: vi.fn(),
  reopenInvoice: vi.fn(),
}))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

const { toast } = await import('sonner')

const CARD = 'card-1'

const invoice = (overrides: Partial<Invoice> = {}): Invoice => ({
  month: 11,
  year: 2026,
  status: 'open',
  dueDate: '2026-12-20',
  closingDate: '2026-12-13',
  naturalClosingDate: '2026-12-13',
  closedManually: false,
  grossTotal: 420000,
  paymentsTotal: 0,
  netTotal: 420000,
  creditIn: 0,
  creditOut: 0,
  payments: [],
  canClose: true,
  canReopen: false,
  canAddPayment: true,
  canEditPayments: true,
  ...overrides,
})

function renderSummary(data: Invoice) {
  vi.mocked(getInvoice).mockResolvedValue({ invoice: data })
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <NuqsTestingAdapter>
      <QueryClientProvider client={client}>
        <Suspense fallback="carregando">
          <InvoiceStatusSummary cardId={CARD} />
        </Suspense>
      </QueryClientProvider>
    </NuqsTestingAdapter>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('InvoiceStatusSummary - close / reopen', () => {
  it('previews the effect and closes the open invoice on confirmation', async () => {
    vi.mocked(getClosePreview).mockResolvedValue({
      month: 11,
      year: 2026,
      closingDate: '2026-12-02',
      naturalClosingDate: '2026-12-13',
      affectedPurchases: 3,
    })
    vi.mocked(closeInvoice).mockResolvedValue({
      month: 11,
      year: 2026,
      closedAt: '2026-12-02',
      affectedPurchases: 3,
    })
    const user = userEvent.setup()
    renderSummary(invoice())

    await user.click(await screen.findByRole('button', { name: 'Fechar fatura' }))

    const dialog = await screen.findByRole('alertdialog')
    expect(getClosePreview).toHaveBeenCalledWith(CARD)
    expect(await screen.findByText(/3 compras já lançadas nesse período/)).toBeInTheDocument()
    expect(dialog).toHaveTextContent('será fechada hoje (02/12)')
    expect(dialog).toHaveTextContent('fechamento previsto em 13/12')

    await user.click(screen.getAllByRole('button', { name: 'Fechar fatura' }).at(-1) as HTMLElement)

    await waitFor(() => expect(closeInvoice).toHaveBeenCalledWith(CARD))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
  })

  it('hides the close action when the API does not allow it', async () => {
    renderSummary(invoice({ status: 'paid', canClose: false, canAddPayment: false }))

    expect(await screen.findByText('Paga')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Fechar fatura' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Reabrir' })).not.toBeInTheDocument()
    expect(getClosePreview).not.toHaveBeenCalled()
  })

  it('reopens a manually closed invoice', async () => {
    vi.mocked(reopenInvoice).mockResolvedValue({ month: 11, year: 2026, affectedPurchases: 2 })
    const user = userEvent.setup()
    renderSummary(
      invoice({
        status: 'closed',
        closingDate: '2026-11-28',
        closedManually: true,
        canClose: false,
        canReopen: true,
        canAddPayment: false,
      }),
    )

    expect(
      await screen.findByText('Fechou em 28/11 · manual', { exact: false }),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Reabrir' }))
    expect(await screen.findByRole('alertdialog')).toHaveTextContent(
      'volta a fechar na data prevista (13/12)',
    )

    await user.click(screen.getByRole('button', { name: 'Reabrir fatura' }))

    await waitFor(() =>
      expect(reopenInvoice).toHaveBeenCalledWith({ cardId: CARD, month: 11, year: 2026 }),
    )
  })

  it('keeps the dialog open and reports the API error when closing fails', async () => {
    vi.mocked(getClosePreview).mockResolvedValue({
      month: 11,
      year: 2026,
      closingDate: '2026-12-02',
      naturalClosingDate: '2026-12-13',
      affectedPurchases: 0,
    })
    vi.mocked(closeInvoice).mockRejectedValue(new Error('A fatura não está aberta.'))
    const user = userEvent.setup()
    renderSummary(invoice())

    await user.click(await screen.findByRole('button', { name: 'Fechar fatura' }))
    await screen.findByText(/Nenhuma compra já lançada/)
    await user.click(screen.getAllByRole('button', { name: 'Fechar fatura' }).at(-1) as HTMLElement)

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('A fatura não está aberta.'))
    expect(screen.getByRole('alertdialog')).toBeInTheDocument()
  })

  it('explains when the preview cannot be loaded and blocks the confirmation', async () => {
    vi.mocked(getClosePreview).mockRejectedValue(new Error('boom'))
    const user = userEvent.setup()
    renderSummary(invoice())

    await user.click(await screen.findByRole('button', { name: 'Fechar fatura' }))

    expect(await screen.findByText(/Não foi possível simular o fechamento/)).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Fechar fatura' }).at(-1)).toBeDisabled()
  })

  it('offers the open invoice when viewing a closed one waiting for its due date', async () => {
    const user = userEvent.setup()
    renderSummary(
      invoice({
        status: 'closed',
        closingDate: '2026-12-13',
        canClose: false,
        canAddPayment: false,
      }),
    )

    await user.click(await screen.findByRole('button', { name: 'Ver fatura aberta' }))

    await waitFor(() =>
      expect(getInvoice).toHaveBeenLastCalledWith({ cardId: CARD, month: 0, year: 2027 }),
    )
  })
})
