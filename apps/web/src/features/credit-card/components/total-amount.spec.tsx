// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import type { Invoice } from '@/features/credit-card/api/get-invoice'

import { TotalAmount } from './total-amount'

const invoice: Invoice = {
  month: 11,
  year: 2026,
  status: 'open',
  dueDate: '2026-12-20',
  closingDate: '2026-12-13',
  naturalClosingDate: '2026-12-13',
  closedManually: false,
  grossTotal: 420000,
  paymentsTotal: 120000,
  netTotal: 300000,
  creditIn: 0,
  creditOut: 0,
  payments: [{ id: 'p1', amount: 120000, paidAt: '2026-12-02' }],
  canClose: true,
  canReopen: false,
  canAddPayment: true,
  canEditPayments: true,
}

const state = vi.hoisted(() => ({ invoice: null as unknown as Invoice }))

vi.mock('@/features/credit-card/hooks', async importOriginal => ({
  ...(await importOriginal<typeof import('@/features/credit-card/hooks')>()),
  useInvoice: () => ({ data: state.invoice }),
  useCardPurchases: () => ({ data: { purchases: [{}, {}, {}] } }),
  useInvoicePaymentSummary: () => ({ data: { members: [] } }),
}))
vi.mock('@/features/credit-card/components/invoice-payment-summary-dialog', () => ({
  InvoicePaymentSummaryDialog: () => null,
}))

function renderTotal(data: Invoice) {
  state.invoice = data
  const client = new QueryClient()
  return render(
    <QueryClientProvider client={client}>
      <TotalAmount cardId="card-1" />
    </QueryClientProvider>,
  )
}

// Intl separates the currency symbol with a non-breaking space
const brl = (text: string) => new RegExp(text.replace('R$ ', 'R\\$\\s').replace('.', '\\.'))

describe('TotalAmount', () => {
  it('highlights what is left to pay after a partial payment (PRD: 4.200 - 1.200 = 3.000)', () => {
    renderTotal(invoice)

    expect(screen.getByText('A pagar')).toBeInTheDocument()
    expect(screen.getByText(brl('R$ 3.000,00'))).toBeInTheDocument()
    expect(
      screen.getByText(/Total R\$\s4\.200,00 · pago antecipado R\$\s1\.200,00/),
    ).toBeInTheDocument()
    expect(
      within(screen.getByRole('region', { name: 'Pagamentos antecipados' })).getByText('02/12'),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Pagar parte da fatura/ })).toBeInTheDocument()
  })

  it('shows the gross total without partial payments', () => {
    renderTotal({ ...invoice, paymentsTotal: 0, netTotal: 420000, payments: [] })

    expect(screen.queryByText('A pagar')).not.toBeInTheDocument()
    expect(screen.getByText(brl('R$ 4.200,00'))).toBeInTheDocument()
  })

  it('hides the payment action on a settled invoice and stops showing it as a debt', () => {
    renderTotal({
      ...invoice,
      status: 'paid',
      paymentsTotal: 420000,
      netTotal: 0,
      canAddPayment: false,
    })

    expect(screen.getByText(brl('R$ 0,00'))).not.toHaveClass('text-destructive')
    expect(screen.queryByRole('button', { name: /Pagar parte da fatura/ })).not.toBeInTheDocument()
  })

  it('shows the credit received from the previous invoice (QA BUG-02)', () => {
    renderTotal({
      ...invoice,
      grossTotal: 300000,
      paymentsTotal: 0,
      creditIn: 30000,
      netTotal: 270000,
      payments: [],
    })

    expect(screen.getByText('A pagar')).toBeInTheDocument()
    expect(screen.getByText(brl('R$ 2.700,00'))).toBeInTheDocument()
    expect(screen.getByText(/crédito da fatura anterior R\$\s300,00/)).toBeInTheDocument()
  })

  it('tells where the excess of a shrunken invoice went (QA BUG-02)', () => {
    renderTotal({
      ...invoice,
      status: 'paid',
      grossTotal: 120000,
      paymentsTotal: 150000,
      netTotal: 0,
      creditOut: 30000,
      canAddPayment: false,
      payments: [{ id: 'p1', amount: 150000, paidAt: '2026-12-02' }],
    })

    expect(
      screen.getByText(/R\$\s300,00 pagos a mais viram crédito na próxima fatura/),
    ).toBeInTheDocument()
  })
})
