import { Pencil, Trash2, Undo2, UndoDot } from 'lucide-react'
import type { ElementType } from 'react'
import type { z } from 'zod'

import type { GetCardPurchasesItem } from '@/features/credit-card/api/get-card-purchases'

type Purchase = z.infer<typeof GetCardPurchasesItem>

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

      <Separator />

      <Item variant="destructive" onClick={onDelete}>
        <Trash2 /> Excluir
      </Item>
    </>
  )
}
