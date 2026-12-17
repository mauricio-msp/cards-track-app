// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { z } from 'zod'

import type { GetCardPurchasesItem } from '@/features/credit-card/api/get-card-purchases'
import {
  getPurchaseEditContext,
  type PurchaseEditContext,
} from '@/features/credit-card/api/get-purchase-edit-context'
import { updatePurchase } from '@/features/credit-card/api/update-purchase'

import { UpdatePurchaseForm } from './update-purchase-form'

vi.mock('@/features/credit-card/api/get-purchase-edit-context', async importOriginal => ({
  ...(await importOriginal<object>()),
  getPurchaseEditContext: vi.fn(),
}))
vi.mock('@/features/credit-card/api/update-purchase', () => ({ updatePurchase: vi.fn() }))
vi.mock('@/features/member/hooks', () => ({
  useMembers: () => ({
    data: {
      members: [
        { id: 'm-1', name: 'Ana', relationship: 'Eu' },
        { id: 'm-2', name: 'Bia', relationship: 'Irmã' },
      ],
    },
  }),
}))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

const { toast } = await import('sonner')

type Purchase = z.infer<typeof GetCardPurchasesItem>

const listItem = { purchaseMemberId: 'pm-1' } as Purchase

const context = (overrides: Partial<PurchaseEditContext> = {}): PurchaseEditContext => ({
  purchaseId: 'p-1',
  cardId: 'card-1',
  description: 'Notebook',
  category: 'Eletrônicos',
  purchaseDate: '2026-12-15',
  installmentsCount: 3,
  kind: 'purchase',
  subscriptionId: null,
  subscriptionAmount: null,
  members: [
    {
      memberId: 'm-1',
      name: 'Ana',
      amount: 30000,
      installmentAmount: 10000,
      startInstallment: 1,
      endInstallment: 3,
    },
    {
      memberId: 'm-2',
      name: 'Bia',
      amount: 10000,
      installmentAmount: 5000,
      startInstallment: 2,
      endInstallment: 3,
    },
  ],
  lock: { financialLocked: false, reason: null },
  ...overrides,
})

const subscriptionCharge = (overrides: Partial<PurchaseEditContext> = {}) =>
  context({
    description: 'Streaming',
    category: 'Assinatura',
    purchaseDate: '2026-12-16',
    installmentsCount: 1,
    subscriptionId: 'sub-1',
    subscriptionAmount: 3990,
    members: [
      {
        memberId: 'm-1',
        name: 'Ana',
        amount: 3990,
        installmentAmount: 3990,
        startInstallment: 1,
        endInstallment: 1,
      },
    ],
    ...overrides,
  })

function renderDialog() {
  const onOpenChange = vi.fn()
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  const invalidate = vi.spyOn(client, 'invalidateQueries')
  render(
    <QueryClientProvider client={client}>
      <UpdatePurchaseForm purchase={listItem} open onOpenChange={onOpenChange} />
    </QueryClientProvider>,
  )
  const invalidatedKeys = () => invalidate.mock.calls.map(([filters]) => filters?.queryKey)
  return { onOpenChange, invalidatedKeys }
}

const amountInput = (name: string) => screen.getByLabelText(`${name}:`)

beforeEach(() => {
  vi.clearAllMocks()
})

describe('UpdatePurchaseForm', () => {
  it('starts from the edit context, including each member range', async () => {
    vi.mocked(getPurchaseEditContext).mockResolvedValue(context())

    renderDialog()

    expect(await screen.findByDisplayValue('Notebook')).toBeInTheDocument()
    expect(getPurchaseEditContext).toHaveBeenCalledWith('pm-1')
    expect(amountInput('Ana')).toHaveValue('100,00')
    expect(amountInput('Bia')).toHaveValue('50,00')
    expect(screen.getByLabelText('Número de parcelas')).toHaveValue('3')
    expect(screen.getByRole('button', { name: '15/12/2026' })).toBeEnabled()
  })

  it('locks money fields with the reason linked to them, keeping text editable', async () => {
    vi.mocked(getPurchaseEditContext).mockResolvedValue(
      context({ lock: { financialLocked: true, reason: 'invoice_closed' } }),
    )

    renderDialog()

    const reason = await screen.findByText(
      'Fatura fechada - só descrição e categoria podem ser alteradas',
    )
    expect(screen.getByRole('button', { name: '15/12/2026' })).toBeDisabled()
    expect(amountInput('Ana')).toBeDisabled()
    expect(screen.getByLabelText('Número de parcelas')).toBeDisabled()
    expect(screen.getByRole('switch')).toHaveAttribute('aria-disabled', 'true')
    expect(amountInput('Ana').closest('fieldset')).toHaveAttribute('aria-describedby', reason.id)
    expect(screen.getByLabelText('Descrição da compra')).toBeEnabled()
  })

  it('submits the API payload and closes the dialog', async () => {
    vi.mocked(getPurchaseEditContext).mockResolvedValue(context())
    vi.mocked(updatePurchase).mockResolvedValue({
      purchaseId: 'p-1',
      financial: false,
      appliedToSubscription: false,
      message: 'ok',
    })
    const user = userEvent.setup()
    const { onOpenChange, invalidatedKeys } = renderDialog()

    const description = await screen.findByLabelText('Descrição da compra')
    await user.clear(description)
    await user.type(description, 'Notebook Dell')
    await user.click(screen.getByRole('button', { name: 'Salvar alterações' }))

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
    expect(invalidatedKeys()).not.toContainEqual(['subscriptions'])
    // Ranges come back as saved: Bia pays installments 2 to 3 only.
    expect(vi.mocked(updatePurchase).mock.calls[0][0]).toEqual({
      pmId: 'pm-1',
      description: 'Notebook Dell',
      category: 'Eletrônicos',
      purchaseDate: '2026-12-15',
      installmentsCount: 3,
      members: [
        { id: 'm-1', name: 'Ana', amount: 30000, startInstallment: 1, endInstallment: 3 },
        { id: 'm-2', name: 'Bia', amount: 15000, startInstallment: 2, endInstallment: 3 },
      ],
      applyToSubscription: false,
    })
    expect(toast.success).toHaveBeenCalledWith('Despesa atualizada.')
  })

  it('keeps values typed for a member when another member is added', async () => {
    vi.mocked(getPurchaseEditContext).mockResolvedValue(
      context({ installmentsCount: 1, members: [context().members[0]] }),
    )
    const user = userEvent.setup()
    renderDialog()

    await screen.findByDisplayValue('Notebook')
    await user.clear(amountInput('Ana'))
    await user.type(amountInput('Ana'), '12345')
    expect(amountInput('Ana')).toHaveValue('123,45')

    await user.click(screen.getByPlaceholderText('Adicione um ou mais membros'))
    await user.click(await screen.findByRole('option', { name: 'Bia' }))

    expect(await screen.findByLabelText('Bia:')).toBeInTheDocument()
    expect(amountInput('Ana')).toHaveValue('123,45')
  })

  it('keeps the dialog open and shows the API error', async () => {
    vi.mocked(getPurchaseEditContext).mockResolvedValue(context())
    vi.mocked(updatePurchase).mockRejectedValue(
      new Error('Fatura paga - só descrição e categoria podem ser alteradas'),
    )
    const user = userEvent.setup()
    const { onOpenChange } = renderDialog()

    await screen.findByDisplayValue('Notebook')
    await user.click(screen.getByRole('button', { name: 'Salvar alterações' }))

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        'Fatura paga - só descrição e categoria podem ser alteradas',
      ),
    )
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  describe('apply to next charges (RF-13, RF-14)', () => {
    const optionName = 'Aplicar novo valor às próximas cobranças'

    it('is not offered on a purchase without subscription', async () => {
      vi.mocked(getPurchaseEditContext).mockResolvedValue(context())
      renderDialog()

      await screen.findByDisplayValue('Notebook')
      expect(screen.queryByLabelText(optionName)).not.toBeInTheDocument()
    })

    it('appears only after the charge value changes, unchecked by default', async () => {
      vi.mocked(getPurchaseEditContext).mockResolvedValue(subscriptionCharge())
      vi.mocked(updatePurchase).mockResolvedValue({
        purchaseId: 'p-1',
        financial: true,
        appliedToSubscription: true,
        message: 'ok',
      })
      const user = userEvent.setup()
      const { onOpenChange, invalidatedKeys } = renderDialog()

      await screen.findByDisplayValue('Streaming')
      expect(screen.queryByLabelText(optionName)).not.toBeInTheDocument()

      await user.clear(amountInput('Ana'))
      await user.type(amountInput('Ana'), '4590')

      const option = await screen.findByRole('checkbox', { name: optionName })
      expect(option).not.toBeChecked()
      expect(screen.getByText(/passa de R\$\s39,90 para R\$\s45,90/)).toBeInTheDocument()

      await user.click(option)
      await user.click(screen.getByRole('button', { name: 'Salvar alterações' }))

      await waitFor(() => expect(updatePurchase).toHaveBeenCalled())
      expect(vi.mocked(updatePurchase).mock.calls[0][0]).toEqual(
        expect.objectContaining({
          installmentsCount: 1,
          members: [
            { id: 'm-1', name: 'Ana', amount: 4590, startInstallment: 1, endInstallment: 1 },
          ],
          applyToSubscription: true,
        }),
      )
      await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
      expect(invalidatedKeys()).toEqual(expect.arrayContaining([['cards'], ['subscriptions']]))
    })

    it('is not offered when the subscription is inactive', async () => {
      vi.mocked(getPurchaseEditContext).mockResolvedValue(
        subscriptionCharge({ subscriptionAmount: null }),
      )
      const user = userEvent.setup()
      renderDialog()

      await screen.findByDisplayValue('Streaming')
      await user.clear(amountInput('Ana'))
      await user.type(amountInput('Ana'), '4590')

      expect(screen.queryByLabelText(optionName)).not.toBeInTheDocument()
    })
  })

  describe('QA regressions (bugs.md)', () => {
    it('BUG-03: keeps the member of a subscription charge fixed, saying why (RF-24)', async () => {
      vi.mocked(getPurchaseEditContext).mockResolvedValue(subscriptionCharge())
      renderDialog()

      await screen.findByDisplayValue('Streaming')
      const membersInput = screen.getByPlaceholderText('Adicione um ou mais membros')
      const hint = screen.getByText(
        'O membro da cobrança é o da assinatura - para trocar, altere a assinatura',
      )
      expect(membersInput).toBeDisabled()
      expect(membersInput).toHaveAttribute('aria-describedby', hint.id)
      // Base UI keeps the chip's remove button focusable-off via aria-disabled.
      expect(screen.getByRole('button', { name: 'Remover Ana' })).toHaveAttribute(
        'aria-disabled',
        'true',
      )
      // The amount stays editable: that is how a price adjustment is made.
      expect(amountInput('Ana')).toBeEnabled()
    })

    it('BUG-02: rejects a zero amount in the form with a PT-BR message', async () => {
      vi.mocked(getPurchaseEditContext).mockResolvedValue(context())
      const user = userEvent.setup()
      renderDialog()

      await screen.findByDisplayValue('Notebook')
      await user.clear(amountInput('Ana'))
      await user.type(amountInput('Ana'), '0')
      await user.click(screen.getByRole('button', { name: 'Salvar alterações' }))

      expect(await screen.findByText('Informe um valor maior que zero')).toBeInTheDocument()
      expect(amountInput('Ana')).toHaveAttribute('aria-invalid', 'true')
      expect(updatePurchase).not.toHaveBeenCalled()
    })

    it('BUG-04/05: shows why it cannot save without members', async () => {
      vi.mocked(getPurchaseEditContext).mockResolvedValue(context())
      const user = userEvent.setup()
      renderDialog()

      await screen.findByDisplayValue('Notebook')
      // BUG-05: each chip's remove button has an accessible name.
      await user.click(screen.getByRole('button', { name: 'Remover Bia' }))
      await user.click(screen.getByRole('button', { name: 'Remover Ana' }))
      await user.click(screen.getByRole('button', { name: 'Salvar alterações' }))

      expect(await screen.findByText('Selecione ao menos um membro')).toBeInTheDocument()
      expect(screen.getByPlaceholderText('Adicione um ou mais membros')).toHaveAttribute(
        'aria-invalid',
        'true',
      )
      expect(updatePurchase).not.toHaveBeenCalled()
    })

    it('BUG-06/07: a locked purchase dims the installments card and shows ranges as text', async () => {
      vi.mocked(getPurchaseEditContext).mockResolvedValue(
        context({ lock: { financialLocked: true, reason: 'invoice_paid' } }),
      )
      renderDialog()

      await screen.findByDisplayValue('Notebook')
      expect(screen.getByRole('switch').closest('[data-disabled]')).not.toBeNull()
      expect(screen.getByText('Parcelas 1 a 3')).toBeInTheDocument()
      expect(screen.getByText('Parcelas 2 a 3')).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Detalhar parcelas' })).not.toBeInTheDocument()
    })

    it('BUG-07: a single-installment subscription charge has no range to detail', async () => {
      vi.mocked(getPurchaseEditContext).mockResolvedValue(subscriptionCharge())
      renderDialog()

      await screen.findByDisplayValue('Streaming')
      expect(screen.queryByRole('button', { name: 'Detalhar parcelas' })).not.toBeInTheDocument()
    })
  })

  describe('edit context states', () => {
    it('shows a loading state while the purchase loads', async () => {
      vi.mocked(getPurchaseEditContext).mockReturnValue(new Promise(() => {}))
      renderDialog()

      expect(await screen.findByLabelText('Carregando despesa')).toHaveAttribute(
        'aria-busy',
        'true',
      )
    })

    it('shows the error and retries', async () => {
      vi.mocked(getPurchaseEditContext)
        .mockRejectedValueOnce(new Error('Compra não encontrada!'))
        .mockResolvedValueOnce(context())
      const user = userEvent.setup()
      renderDialog()

      expect(await screen.findByText('Compra não encontrada!')).toBeInTheDocument()
      await user.click(screen.getByRole('button', { name: 'Tentar novamente' }))

      expect(await screen.findByDisplayValue('Notebook')).toBeInTheDocument()
      expect(getPurchaseEditContext).toHaveBeenCalledTimes(2)
    })
  })
})
