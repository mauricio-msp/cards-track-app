import { Link } from '@tanstack/react-router'
import { Plus, User, UserX } from 'lucide-react'
import { useMemo } from 'react'

import { Avatar, AvatarFallback } from '@/components/ui/avatar'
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
import { HiddenValue } from '@/components/ui/hidden-value'
import { Progress } from '@/components/ui/progress'
import { Separator } from '@/components/ui/separator'
import { CreatePurchaseForm } from '@/features/credit-card/components/forms'
import { useCardPurchases, useMonthTotalAmountCard } from '@/features/credit-card/hooks'
import { formatPrice, getInitialLetters } from '@/lib/utils'

type Member = {
  id: string
  name: string
  relationship: string
  installmentAmount: number
}

export function PurchasesMembersList({ cardId }: { cardId: string }) {
  const {
    data: { purchases },
  } = useCardPurchases(cardId)

  const {
    data: { totalAmountMonth },
  } = useMonthTotalAmountCard(cardId)

  const { members, memberByPurchases } = useMemo(() => {
    const members = purchases.flatMap(purchase => purchase.members)
    const memberByPurchases = members.reduce(
      (acc, member) => {
        const id = member.id
        if (!acc[id]) {
          acc[id] = {
            id,
            name: member.name,
            relationship: member.relationship,
            installmentAmount: 0,
          }
        }
        acc[id].installmentAmount += member.installmentAmount
        return acc
      },
      {} as Record<string, Omit<Member, 'remainingInstallments'>>,
    )
    return { members, memberByPurchases }
  }, [purchases])

  return (
    <Card
      data-few={purchases.length === 0}
      data-many={purchases.length >= 3}
      className="sticky top-4 col-span-1 data-[few=true]:min-h-109 data-[many=true]:self-start lg:col-span-2 xl:col-span-1"
    >
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <User />
          Total por Pessoa
        </CardTitle>
        <CardDescription className="hidden text-sm text-muted-foreground sm:flex">
          Distribuição do total da fatura entre os membros para o período selecionado.
        </CardDescription>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col gap-4">
        {Object.values(memberByPurchases)
          .sort((a, b) => b.installmentAmount - a.installmentAmount)
          .map(member => {
            const percentUsage = (member.installmentAmount / totalAmountMonth) * 100

            return (
              <Link
                to="/members/$id"
                key={member.id}
                params={{ id: member.id }}
                className="space-y-3"
                aria-label={`Ver detalhes de ${member.name}`}
              >
                <div className="flex items-center gap-2">
                  <Avatar>
                    <AvatarFallback className="icon-tile text-primary">
                      {getInitialLetters(member.name)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex flex-col">
                    <span className="text-sm">{member.name}</span>
                    <span className="text-xs text-muted-foreground lowercase">
                      {member.relationship}
                    </span>
                  </div>

                  <div className="ml-auto flex flex-col text-right">
                    <HiddenValue className="mb-0.5 h-4 w-16">
                      <span className="text-sm font-semibold">
                        {formatPrice(member.installmentAmount / 100)}
                      </span>
                    </HiddenValue>
                    <span className="text-xs text-muted-foreground">
                      <HiddenValue placeholder="****">{percentUsage.toFixed(1)}%</HiddenValue>
                    </span>
                  </div>
                </div>
                <Progress
                  value={percentUsage}
                  className="h-1.5"
                  aria-label={`${member.name} representa ${percentUsage.toFixed(1)}% do total`}
                />
              </Link>
            )
          })}

        {members.length ? (
          <>
            <Separator />

            <div className="flex items-center justify-between">
              <span className="text-lg">Total Geral</span>
              <HiddenValue className="h-7 w-24">
                <span className="text-xl font-semibold text-destructive">
                  {formatPrice(totalAmountMonth / 100)}
                </span>
              </HiddenValue>
            </div>
          </>
        ) : (
          <Empty className="border border-dashed px-2 py-8">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <UserX />
              </EmptyMedia>
              <EmptyTitle>Nenhum membro registrado</EmptyTitle>
              <EmptyDescription>
                Nenhum dos membros registrados possui despesas neste cartão de crédito ainda.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <CreatePurchaseForm>
                <Button variant="outline" size="sm" className="cursor-pointer">
                  <Plus />
                  Adicionar despesa
                </Button>
              </CreatePurchaseForm>
            </EmptyContent>
          </Empty>
        )}
      </CardContent>
    </Card>
  )
}
