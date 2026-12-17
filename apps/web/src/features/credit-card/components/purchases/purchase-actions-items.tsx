import { Pencil, Trash2, Undo2, UndoDot } from 'lucide-react'
import { type ElementType, useId } from 'react'
import type { z } from 'zod'

import type { GetCardPurchasesItem } from '@/features/credit-card/api/get-card-purchases'

type Purchase = z.infer<typeof GetCardPurchasesItem>

/** Why a subscription charge cannot be deleted (RF-24): the next sync would recreate it. */
export const SUBSCRIPTION_DELETE_BLOCKED_REASON = 'Desative a assinatura para parar de cobrar'

interface MenuComponents {
  Group: ElementType
  Item: ElementType
  Sub: ElementType
  SubTrigger: ElementType
  SubContent: ElementType
  Separator: ElementType
}

interface PurchaseActionsItemsProps {
  components: MenuComponents
  purchase: Purchase
  isComplete: boolean
  isAnticipated: boolean
  onEdit: () => void
  onSelectAnticipate: (count: number) => void
  onRevertAnticipation: () => void
  onDelete: () => void
}

// Items let the menu close normally on select (no preventDefault): a menu left open
// behind a dialog keeps focus and breaks the dialog's focus management. The parent
// suppresses the menu's close auto-focus when an item opens a dialog.
export function PurchaseActionsItems({
  components: { Group, Item, Sub, SubTrigger, SubContent, Separator },
  purchase,
  isComplete,
  isAnticipated,
  onEdit,
  onSelectAnticipate,
  onRevertAnticipation,
  onDelete,
}: PurchaseActionsItemsProps) {
  const deleteBlocked = Boolean(purchase.subscriptionId)
  // A settled purchase is no longer deleted from the menu; a subscription charge (always
  // settled in its own invoice) still lists the item, disabled, to explain why (RF-24).
  const showDelete = !isComplete || deleteBlocked
  const blockedReasonId = useId()

  return (
    <>
      <Group>
        <Item onClick={onEdit}>
          <Pencil /> Editar
        </Item>
      </Group>

      {!isComplete && purchase.anticipatableInstallments > 0 && (
        <Sub>
          <SubTrigger>
            <UndoDot className="mr-2" /> Antecipar parcelas
          </SubTrigger>
          <SubContent className="min-w-20">
            {Array.from({ length: purchase.anticipatableInstallments }, (_, i) => (
              <Item key={i} onClick={() => onSelectAnticipate(i + 1)}>
                {i + 1}x
              </Item>
            ))}
          </SubContent>
        </Sub>
      )}

      {isAnticipated && (
        <Item onClick={onRevertAnticipation}>
          <Undo2 /> Desfazer antecipação
        </Item>
      )}

      {showDelete && <Separator />}

      {/* Disabled, not hidden: the reason is visible and read as the item's description. */}
      {showDelete && (
        <Item
          variant="destructive"
          disabled={deleteBlocked}
          aria-describedby={deleteBlocked ? blockedReasonId : undefined}
          onClick={onDelete}
        >
          <Trash2 /> Excluir
        </Item>
      )}
      {showDelete && deleteBlocked && (
        // Outside the item: a disabled item is dimmed to 50% and would take the reason's
        // contrast with it. Hidden from the menu's reading order; aria-describedby reads it.
        <p id={blockedReasonId} aria-hidden className="px-2 pb-1.5 text-xs text-muted-foreground">
          {SUBSCRIPTION_DELETE_BLOCKED_REASON}
        </p>
      )}
    </>
  )
}
