// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { z } from 'zod'

import type { GetCardPurchasesItem } from '@/features/credit-card/api/get-card-purchases'

import { SUBSCRIPTION_DELETE_BLOCKED_REASON } from './purchase-actions-items'
import { PurchasesItem } from './purchases-item'

type Purchase = z.infer<typeof GetCardPurchasesItem>

// Settled in the selected invoice: a cash purchase or a subscription charge.
const settled = (overrides: Partial<Purchase> = {}): Purchase => ({
  purchaseMemberId: 'pm-1',
  groupId: 'p-1',
  description: 'Streaming',
  category: 'Assinatura',
  purchaseDate: new Date(2026, 11, 16),
  totalAmount: 3990,
  installmentsCount: 1,
  kind: 'purchase',
  elapsedInstallments: 1,
  remainingInstallments: 0,
  anticipatableInstallments: 0,
  anticipationDiscount: 0,
  subscriptionId: null,
  members: [
    {
      id: 'm-1',
      name: 'Ana',
      relationship: 'Eu',
      installmentAmount: 3990,
      perInstallmentAmount: 3990,
      totalOwed: 3990,
    },
  ],
  ...overrides,
})

async function openActions(purchase: Purchase) {
  const user = userEvent.setup()
  render(
    <QueryClientProvider client={new QueryClient()}>
      <PurchasesItem
        purchase={purchase}
        onAnticipate={vi.fn()}
        onRevertAnticipation={vi.fn()}
        onDelete={vi.fn()}
      />
    </QueryClientProvider>,
  )
  await user.click(screen.getByRole('button', { name: 'Ações da despesa' }))
}

describe('PurchasesItem actions', () => {
  it('lets a settled purchase be edited (text is always editable)', async () => {
    await openActions(settled({ description: 'Mercado', category: 'Alimentação' }))

    expect(await screen.findByRole('menuitem', { name: 'Editar' })).toBeInTheDocument()
    expect(screen.queryByRole('menuitem', { name: 'Excluir' })).not.toBeInTheDocument()
  })

  it('shows why a subscription charge cannot be deleted (RF-24)', async () => {
    await openActions(settled({ subscriptionId: 'sub-1' }))

    expect(await screen.findByRole('menuitem', { name: 'Editar' })).toBeInTheDocument()
    const remove = screen.getByRole('menuitem', {
      name: 'Excluir',
      description: SUBSCRIPTION_DELETE_BLOCKED_REASON,
    })
    expect(remove).toHaveAttribute('aria-disabled', 'true')
  })
})
