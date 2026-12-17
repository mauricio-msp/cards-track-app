// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { type ReactNode, useRef } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { Button } from '@/components/ui/button'
import {
  createInvoicePayment,
  deleteInvoicePayment,
  updateInvoicePayment,
} from '@/features/credit-card/api/invoice-payments'

import { InvoicePaymentDialog } from './invoice-payment-dialog'
import { InvoicePaymentsList } from './invoice-payments-list'

vi.mock('@/features/credit-card/api/invoice-payments', () => ({
  createInvoicePayment: vi.fn(),
  updateInvoicePayment: vi.fn(),
  deleteInvoicePayment: vi.fn(),
}))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

const { toast } = await import('sonner')

const CARD = 'card-1'

const todayIso = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function wrap(ui: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>)
}

async function openNewPaymentDialog(maxCents: number) {
  const user = userEvent.setup()
  wrap(
    <InvoicePaymentDialog cardId={CARD} maxCents={maxCents}>
      <Button>Pagar parte da fatura</Button>
    </InvoicePaymentDialog>,
  )
  await user.click(screen.getByRole('button', { name: 'Pagar parte da fatura' }))
  return user
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('InvoicePaymentDialog', () => {
  it('registers the value in cents dated today (PRD: pay 1.200 of 4.200)', async () => {
    vi.mocked(createInvoicePayment).mockResolvedValue({
      payment: { id: 'p1', amount: 120000, paidAt: todayIso() },
    })
    const user = await openNewPaymentDialog(420000)

    await user.type(screen.getByLabelText('Valor pago'), '120000')
    expect(screen.getByLabelText('Valor pago')).toHaveValue('1.200,00')
    await user.click(screen.getByRole('button', { name: 'Registrar pagamento' }))

    await waitFor(() =>
      expect(createInvoicePayment).toHaveBeenCalledWith({
        cardId: CARD,
        amount: 120000,
        paidAt: todayIso(),
      }),
    )
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('keeps the dialog open and reports the API error when saving fails', async () => {
    vi.mocked(createInvoicePayment).mockRejectedValue(new Error('A fatura não está aberta.'))
    const user = await openNewPaymentDialog(420000)

    await user.type(screen.getByLabelText('Valor pago'), '1000')
    await user.click(screen.getByRole('button', { name: 'Registrar pagamento' }))

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('A fatura não está aberta.'))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('blocks a value above what is left to pay', async () => {
    const user = await openNewPaymentDialog(300000)

    await user.type(screen.getByLabelText('Valor pago'), '300001')
    await user.click(screen.getByRole('button', { name: 'Registrar pagamento' }))

    expect(await screen.findByText(/Valor acima do restante da fatura/)).toBeInTheDocument()
    expect(screen.getByLabelText('Valor pago')).toHaveAccessibleDescription(
      /Valor acima do restante da fatura/,
    )
    expect(createInvoicePayment).not.toHaveBeenCalled()
  })

  it('requires a value', async () => {
    const user = await openNewPaymentDialog(300000)

    await user.click(screen.getByRole('button', { name: 'Registrar pagamento' }))

    expect(await screen.findByText('Informe o valor')).toBeInTheDocument()
    expect(createInvoicePayment).not.toHaveBeenCalled()
  })

  it('labels the date picker', async () => {
    await openNewPaymentDialog(300000)
    expect(screen.getByLabelText('Data do pagamento')).toHaveTextContent(
      new Date().toLocaleDateString('pt-BR'),
    )
  })

  it('edits a payment', async () => {
    vi.mocked(updateInvoicePayment).mockResolvedValue({
      payment: { id: 'p1', amount: 150000, paidAt: '2026-11-30' },
    })
    const user = userEvent.setup()
    wrap(
      <InvoicePaymentDialog
        cardId={CARD}
        maxCents={150000}
        payment={{ id: 'p1', amount: 120000, paidAt: '2026-11-30' }}
      >
        <Button>Editar</Button>
      </InvoicePaymentDialog>,
    )
    await user.click(screen.getByRole('button', { name: 'Editar' }))

    const input = screen.getByLabelText('Valor pago')
    expect(input).toHaveValue('1.200,00')
    await user.clear(input)
    await user.type(input, '150000')
    await user.click(screen.getByRole('button', { name: 'Salvar alterações' }))

    await waitFor(() =>
      expect(updateInvoicePayment).toHaveBeenCalledWith({
        cardId: CARD,
        paymentId: 'p1',
        amount: 150000,
        paidAt: '2026-11-30',
      }),
    )
  })
})

describe('InvoicePaymentsList', () => {
  const payments = [{ id: 'p1', amount: 120000, paidAt: '2026-11-30' }]
  const invoice = { payments, grossTotal: 420000, paymentsTotal: 120000, creditIn: 0 }

  it('renders nothing without payments', () => {
    const { container } = wrap(
      <InvoicePaymentsList
        cardId={CARD}
        invoice={{
          payments: [],
          grossTotal: 0,
          paymentsTotal: 0,
          creditIn: 0,
          canEditPayments: true,
        }}
      />,
    )
    expect(container).toBeEmptyDOMElement()
  })

  it('is read-only once the invoice is no longer open', () => {
    wrap(<InvoicePaymentsList cardId={CARD} invoice={{ ...invoice, canEditPayments: false }} />)
    expect(screen.getByText('30/11')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Editar pagamento/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Excluir pagamento/ })).not.toBeInTheDocument()
  })

  it('deletes after confirmation, closes the dialog and returns focus to a stable element', async () => {
    vi.mocked(deleteInvoicePayment).mockResolvedValue(undefined)
    const user = userEvent.setup()

    function WithFocusTarget() {
      const ref = useRef<HTMLDivElement>(null)
      return (
        <>
          <div ref={ref} tabIndex={-1} data-testid="total" />
          <InvoicePaymentsList
            cardId={CARD}
            invoice={{ ...invoice, canEditPayments: true }}
            returnFocusRef={ref}
          />
        </>
      )
    }
    wrap(<WithFocusTarget />)

    await user.click(screen.getByRole('button', { name: /Excluir pagamento/ }))
    await user.click(await screen.findByRole('button', { name: 'Excluir' }))

    await waitFor(() =>
      expect(deleteInvoicePayment).toHaveBeenCalledWith({ cardId: CARD, paymentId: 'p1' }),
    )
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    await waitFor(() => expect(screen.getByTestId('total')).toHaveFocus())
  })

  it('limits editing to what is left after the credit received (QA BUG-02)', async () => {
    const user = userEvent.setup()
    // gross 3.000, credit 300, this payment 1.000 → it may go up to 2.700
    wrap(
      <InvoicePaymentsList
        cardId={CARD}
        invoice={{
          payments: [{ id: 'p1', amount: 100000, paidAt: '2026-12-02' }],
          grossTotal: 300000,
          paymentsTotal: 100000,
          creditIn: 30000,
          canEditPayments: true,
        }}
      />,
    )
    await user.click(screen.getByRole('button', { name: /Editar pagamento/ }))

    expect(screen.getByText(/Até R\$\s2\.700,00/)).toBeInTheDocument()
  })
})
