import { BanknoteX, CreditCard, Plus, SearchX } from 'lucide-react'
import { useMemo } from 'react'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import { CreatePurchaseForm } from '@/features/credit-card/components/forms'
import { PurchasesItem } from '@/features/credit-card/components/purchases/purchases-item'
import { PurchasesSearch } from '@/features/credit-card/components/purchases/purchases-search'
import {
  useAnticipatePurchase,
  useCardPurchases,
  useDeletePurchase,
  useRevertAnticipation,
} from '@/features/credit-card/hooks'
import { filterPurchasesBySearch } from '@/features/credit-card/lib/filter-purchases'
import { usePurchasesFilter } from '@/hooks/use-purchases-filter'

export function PurchasesList({ cardId }: { cardId: string }) {
  const { mutateAsync: anticipatePurchaseFn } = useAnticipatePurchase(cardId)
  const { mutateAsync: deletePurchaseFn } = useDeletePurchase(cardId)
  const { mutateAsync: revertAnticipationFn } = useRevertAnticipation(cardId)

  const { search } = usePurchasesFilter()
  const { data } = useCardPurchases(cardId)

  const sortedPurchases = useMemo(
    () => [...data.purchases].sort((a, b) => Number(b.purchaseDate) - Number(a.purchaseDate)),
    [data.purchases],
  )

  const filteredPurchases = useMemo(
    () => filterPurchasesBySearch(sortedPurchases, search),
    [sortedPurchases, search],
  )

  const hasPurchases = sortedPurchases.length > 0
  const noSearchResults = hasPurchases && filteredPurchases.length === 0

  return (
    <Card
      data-few={filteredPurchases.length === 0}
      className="col-span-1 border-0 bg-background py-0 data-[few=true]:min-h-109 sm:border sm:bg-card sm:py-6 lg:col-span-2 xl:col-span-3"
    >
      <CardHeader className="px-0 sm:px-6">
        <CardTitle className="flex items-center gap-2">
          <CreditCard className="size-5" />
          Despesas do Cartão
        </CardTitle>
        <CardDescription className="hidden text-sm text-muted-foreground sm:flex">
          Listagem de todas as despesas registradas neste cartão para o período selecionado,
          incluindo compras únicas e parceladas. Clique com o botão direito em qualquer item para
          editar, antecipar parcelas ou excluir a despesa.
        </CardDescription>
        <PurchasesSearch className="mt-2 sm:max-w-xs" />
      </CardHeader>

      <CardContent className="flex flex-col gap-4 px-0 sm:gap-2 sm:px-6">
        {filteredPurchases.map(purchase => (
          <PurchasesItem
            key={purchase.groupId}
            purchase={purchase}
            onAnticipate={anticipatePurchaseFn}
            onRevertAnticipation={revertAnticipationFn}
            onDelete={deletePurchaseFn}
          />
        ))}

        {!hasPurchases && (
          <Empty className="border border-dashed px-2 py-8">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <BanknoteX />
              </EmptyMedia>
              <EmptyTitle>Nenhuma despesa</EmptyTitle>
              <EmptyDescription>
                Você ainda não registrou despesas para este cartão neste período.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <CreatePurchaseForm>
                <Button variant="outline" size="sm">
                  <Plus className="mr-2 size-4" /> Adicionar despesa
                </Button>
              </CreatePurchaseForm>
            </EmptyContent>
          </Empty>
        )}

        {noSearchResults && (
          <Empty className="border border-dashed px-2 py-8">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <SearchX />
              </EmptyMedia>
              <EmptyTitle>Nenhuma compra encontrada</EmptyTitle>
              <EmptyDescription>
                Nenhuma compra corresponde à sua busca. Ajuste ou limpe o termo.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}
      </CardContent>
    </Card>
  )
}
