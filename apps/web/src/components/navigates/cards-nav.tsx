import { Link } from '@tanstack/react-router'
import { CirclePlus, Inbox, Plus } from 'lucide-react'

import { CreditCardIcon } from '@/components/icons/animated/credit-card'
import { LoopIcon } from '@/components/icons/loop-icon'
import { Button } from '@/components/ui/button'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import { HiddenValue } from '@/components/ui/hidden-value'
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@/components/ui/sidebar'
import { CreateCardForm } from '@/features/credit-card/components/forms'
import { InvoiceStatusIcon } from '@/features/credit-card/components/invoice/invoice-status-badge'
import { useCards } from '@/features/credit-card/hooks'
import { creditCards } from '@/helpers/credit-cards'
import { formatPrice } from '@/lib/utils'

export function CardsNav() {
  const {
    data: { cards },
  } = useCards()

  const sortedCards = [...cards].sort((a, b) => a.name.localeCompare(b.name))

  return (
    <SidebarGroup className="group-data-[collapsible=icon]:hidden">
      <SidebarGroupLabel data-icon-trigger>
        <LoopIcon icon={CreditCardIcon} className="mr-2 text-primary" />
        Meus cartões ({sortedCards.length})
        <CreateCardForm>
          <Button size="icon-sm" variant="ghost" className="ml-auto cursor-pointer">
            <CirclePlus />
          </Button>
        </CreateCardForm>
      </SidebarGroupLabel>
      <SidebarMenu className="gap-2">
        {sortedCards.map(card => (
          <SidebarMenuItem key={card.id}>
            <SidebarMenuButton
              render={<Link to="/credit-card/$id" params={{ id: card.id }} className="h-auto" />}
            >
              {creditCards?.find(cc => cc.name.toLowerCase() === card.name.toLowerCase())?.icon({})}
              <div className="flex flex-1 items-center justify-between">
                <span className="inline-flex items-center gap-1.5">
                  {card.name}
                  <InvoiceStatusIcon status={card.currentInvoice.status} />
                </span>
                <HiddenValue className="h-5 w-20">
                  <span className="inline-flex text-muted-foreground">
                    {formatPrice(card.limit / 100)}
                  </span>
                </HiddenValue>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        ))}

        {!cards.length && (
          <Empty className="mt-2 border border-dashed p-2 md:p-2">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Inbox />
              </EmptyMedia>
              <EmptyTitle>Nenhum cartão de crédito adicionado</EmptyTitle>
              <EmptyDescription>
                Adicione seu primeiro cartão de crédito para começar a rastrear limites, compras e
                gastos mensais.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <CreateCardForm>
                <Button variant="outline" size="sm" className="cursor-pointer">
                  <Plus />
                  Adicionar cartão de crédito
                </Button>
              </CreateCardForm>
            </EmptyContent>
          </Empty>
        )}
      </SidebarMenu>
    </SidebarGroup>
  )
}
