// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { z } from 'zod'

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import type { GetCardPurchasesItem } from '@/features/credit-card/api/get-card-purchases'

import { PurchaseActionsItems, SUBSCRIPTION_DELETE_BLOCKED_REASON } from './purchase-actions-items'

type Purchase = z.infer<typeof GetCardPurchasesItem>

const purchase = (overrides: Partial<Purchase> = {}): Purchase => ({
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
  members: [],
  ...overrides,
})

function renderMenu(item: Purchase) {
  const onDelete = vi.fn()
  render(
    <DropdownMenu defaultOpen>
      <DropdownMenuTrigger>Ações</DropdownMenuTrigger>
      <DropdownMenuContent>
        <PurchaseActionsItems
          components={{
            Group: DropdownMenuGroup,
            Item: DropdownMenuItem,
            Sub: DropdownMenuSub,
            SubTrigger: DropdownMenuSubTrigger,
            SubContent: DropdownMenuSubContent,
            Separator: DropdownMenuSeparator,
          }}
          purchase={item}
          isComplete={false}
          isAnticipated={false}
          onEdit={vi.fn()}
          onSelectAnticipate={vi.fn()}
          onRevertAnticipation={vi.fn()}
          onDelete={onDelete}
        />
      </DropdownMenuContent>
    </DropdownMenu>,
  )
  return { onDelete }
}

describe('PurchaseActionsItems - delete (RF-24)', () => {
  it('disables delete on a subscription charge and announces why', async () => {
    const { onDelete } = renderMenu(purchase({ subscriptionId: 'sub-1' }))

    const item = await screen.findByRole('menuitem', {
      name: 'Excluir',
      description: SUBSCRIPTION_DELETE_BLOCKED_REASON,
    })
    expect(item).toHaveAttribute('aria-disabled', 'true')
    const reason = screen.getByText(SUBSCRIPTION_DELETE_BLOCKED_REASON)
    expect(reason).toBeVisible()
    // BUG-01 regression: inside the disabled item the reason inherited its 50% opacity
    // (contrast ~2.2:1); it must render outside the item.
    expect(item).not.toContainElement(reason)

    await userEvent.click(item)
    expect(onDelete).not.toHaveBeenCalled()
  })

  it('keeps delete enabled on a regular purchase', async () => {
    const { onDelete } = renderMenu(purchase({ subscriptionId: null }))

    const item = await screen.findByRole('menuitem', { name: 'Excluir' })
    expect(item).not.toHaveAttribute('aria-disabled', 'true')
    expect(screen.queryByText(SUBSCRIPTION_DELETE_BLOCKED_REASON)).not.toBeInTheDocument()

    await userEvent.click(item)
    expect(onDelete).toHaveBeenCalledOnce()
  })

  it('keeps editing available on a subscription charge', async () => {
    renderMenu(purchase({ subscriptionId: 'sub-1' }))

    const edit = await screen.findByRole('menuitem', { name: 'Editar' })
    expect(edit).not.toHaveAttribute('aria-disabled', 'true')
  })
})
