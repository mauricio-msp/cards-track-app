import { CreditCard, Pencil, Plus, Trash2 } from 'lucide-react'
import React, { useState } from 'react'

import { ActionAlertDialog } from '@/components/action-alert-dialog'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { HiddenValue } from '@/components/ui/hidden-value'
import { Separator } from '@/components/ui/separator'
import { CreateCardForm, UpdateCardForm } from '@/features/credit-card/components/forms'
import { useCards } from '@/features/credit-card/hooks'
import { useDeleteCard } from '@/features/credit-card/hooks/use-delete-card'
import { creditCards } from '@/helpers/credit-cards'
import { formatPrice } from '@/lib/utils'

export function CardsCard() {
  const {
    data: { cards },
  } = useCards()
  const { mutateAsync: deleteCardFn, isPending: isDeleting } = useDeleteCard()

  const [confirmCardId, setConfirmCardId] = useState<string | null>(null)

  const sortedCards = [...cards].sort((a, b) => a.name.localeCompare(b.name))

  async function handleConfirmDelete() {
    if (!confirmCardId) return
    try {
      await deleteCardFn(confirmCardId)
    } finally {
      setConfirmCardId(null)
    }
  }

  return (
    <>
      <Card>
        <CardHeader className="justify-items-start">
          <div>
            <CardTitle className="flex items-center gap-2">
              <CreditCard className="size-4 text-primary" />
              Cartões
            </CardTitle>
            <CardDescription>Gerencie seus cartões de crédito cadastrados.</CardDescription>
          </div>
          <CreateCardForm>
            <Button variant="outline" size="sm" className="shrink-0">
              <Plus className="size-3.5" />
              Adicionar
            </Button>
          </CreateCardForm>
        </CardHeader>
        <CardContent className="flex flex-col gap-0">
          {sortedCards.map((card, index) => (
            <React.Fragment key={card.id}>
              {index > 0 && <Separator />}
              <div className="flex items-center gap-3 py-3">
                <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted/50">
                  {creditCards
                    .find(cc => cc.name.toLowerCase() === card.name.toLowerCase())
                    ?.icon({}) ?? <CreditCard className="size-4 text-muted-foreground" />}
                </div>
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-sm font-medium capitalize">{card.name}</span>
                  <span className="text-xs text-muted-foreground">
                    Limite:{' '}
                    <HiddenValue placeholder="****">{formatPrice(card.limit / 100)}</HiddenValue>
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <UpdateCardForm card={card}>
                    <Button variant="outline" size="sm" className="min-w-20" disabled={isDeleting}>
                      <Pencil className="size-3.5" />
                      Editar
                    </Button>
                  </UpdateCardForm>
                  <Button
                    size="sm"
                    variant="destructive"
                    className="min-w-20"
                    disabled={isDeleting}
                    onClick={() => setConfirmCardId(card.id)}
                  >
                    <Trash2 className="size-3.5" />
                    Excluir
                  </Button>
                </div>
              </div>
            </React.Fragment>
          ))}

          {cards.length === 0 && (
            <p className="py-4 text-center text-sm text-muted-foreground">
              Nenhum cartão cadastrado.
            </p>
          )}
        </CardContent>
      </Card>

      <ActionAlertDialog
        open={!!confirmCardId}
        icon={<Trash2 />}
        title="Excluir cartão"
        intent="destructive"
        content={
          <span>
            O cartão sai das listas e não recebe novas compras, e as assinaturas dele são
            encerradas. As compras e os pagamentos já registrados continuam no histórico dos
            membros. Esta ação não pode ser desfeita.
          </span>
        }
        isLoading={isDeleting}
        actionLabel="Excluir"
        onConfirm={handleConfirmDelete}
        onOpenChange={open => {
          if (!open) setConfirmCardId(null)
        }}
      />
    </>
  )
}
