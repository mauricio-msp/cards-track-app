import type { LucideIcon } from 'lucide-react'
import { BadgePlus, BanknoteX, Dot, History, Zap } from 'lucide-react'
import React, { type ReactNode, useMemo } from 'react'

import { CardRail } from '@/components/card-rail'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { HiddenValue } from '@/components/ui/hidden-value'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { Competence } from '@/features/credit-card/components/competence'
import { MemberFixedExpenseCard } from '@/features/fixed-expenses/components/member-fixed-expense-card'
import { useMemberFixedExpenses } from '@/features/fixed-expenses/hooks/use-fixed-expenses'
import { MemberPaymentsDialog } from '@/features/member-payments/components/member-payments-dialog'
import { useMemberPurchases } from '@/features/member/hooks/use-member-purchases'
import { usePublicMemberPurchases } from '@/features/member/hooks/use-public-member-purchases'
import { formatPrice } from '@/lib/utils'

type PurchaseItemProps = {
  id: string
  description: string
  purchaseDate: string
  amount: number
  installmentsCount: number
  installmentsAmount: number
  elapsedInstallments: number
  remainingInstallments: number
  anticipatedAt?: string | null
  anticipatedInstallmentsCount?: number | null
  anticipateFromInstallment?: number | null
  isPublic?: boolean
}

type StatusBadge = {
  show: boolean
  className: string
  icon: LucideIcon
  label: string
}

function PurchaseItem({ purchase }: { purchase: PurchaseItemProps }) {
  const descRef = React.useRef<HTMLParagraphElement>(null)
  const [isTruncated, setIsTruncated] = React.useState(false)

  React.useEffect(() => {
    const el = descRef.current
    if (el) setIsTruncated(el.scrollWidth > el.clientWidth)
  }, [])

  const isAnticipated = !!purchase.anticipatedAt && (purchase.anticipatedInstallmentsCount ?? 0) > 0
  const isComplete = purchase.remainingInstallments === 0
  const hasRemainingAfterAnticipation = isAnticipated && purchase.remainingInstallments > 0
  const isNewPurchase =
    !isAnticipated && purchase.installmentsCount > 1 && purchase.elapsedInstallments === 1
  const isLastPayment = isComplete && !isAnticipated

  const statusBadges: StatusBadge[] = [
    {
      show: isAnticipated,
      icon: Zap,
      label: hasRemainingAfterAnticipation ? 'Parcial' : 'Antecipado',
      className:
        'shrink-0 gap-1 text-amber-600 bg-amber-100 dark:bg-amber-950/20 dark:text-amber-400 border border-amber-400',
    },
    {
      show: isNewPurchase,
      icon: BadgePlus,
      label: 'Nova',
      className:
        'shrink-0 gap-1 text-green-600 bg-green-100 dark:bg-green-950/20 dark:text-green-400 border border-green-400',
    },
    {
      show: isLastPayment,
      icon: History,
      label: 'Último',
      className:
        'shrink-0 gap-1 text-red-600 bg-red-100 dark:bg-red-950/20 dark:text-red-400 border border-red-400',
    },
  ]

  return (
    <div
      key={purchase.id}
      className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-0.5 rounded-xl border border-accent bg-muted px-2 py-4 not-last:mb-2 dark:bg-background"
    >
      <div className="flex min-w-0 items-center gap-2">
        <Tooltip>
          <TooltipTrigger render={<p ref={descRef} className="truncate text-sm text-primary" />}>
            {purchase.description}
          </TooltipTrigger>
          {isTruncated && <TooltipContent side="top">{purchase.description}</TooltipContent>}
        </Tooltip>
        {statusBadges
          .filter(b => b.show)
          .map(({ className, icon: Icon, label }) => (
            <Badge key={label} variant="outline" className={className}>
              <Icon className="size-3" />
              {label}
            </Badge>
          ))}
      </div>

      <div className="self-center text-right">
        {purchase.isPublic ? (
          <p className="text-sm font-semibold">{formatPrice(purchase.installmentsAmount / 100)}</p>
        ) : (
          <HiddenValue className="ml-auto h-5 w-20 dark:bg-muted-foreground/20">
            <p className="text-sm font-semibold">
              {formatPrice(purchase.installmentsAmount / 100)}
            </p>
          </HiddenValue>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-x-0.5 gap-y-0 text-xs text-muted-foreground">
        <span>
          {new Date(purchase.purchaseDate).toLocaleDateString('pt-BR', {
            timeZone: 'UTC',
          })}
        </span>

        {purchase.installmentsCount > 1 && (
          <>
            <Dot className="shrink-0" />
            {isAnticipated ? (
              <span className="whitespace-nowrap">
                {purchase.anticipatedInstallmentsCount}x consolidadas
                {hasRemainingAfterAnticipation &&
                  ` · ${purchase.remainingInstallments} restante(s)`}
              </span>
            ) : (
              <span className="whitespace-nowrap">
                {purchase.elapsedInstallments}/{purchase.installmentsCount}x
              </span>
            )}
          </>
        )}
      </div>

      <div className="self-center text-right">
        <span className="text-xs text-muted-foreground">
          {purchase.isPublic ? (
            <>Total: {formatPrice(purchase.amount / 100)}</>
          ) : (
            <>
              Total:{' '}
              <HiddenValue placeholder="****">{formatPrice(purchase.amount / 100)}</HiddenValue>
            </>
          )}
        </span>
      </div>
    </div>
  )
}

type CardWithPurchases = ReturnType<typeof useMemberPurchases>['data']['cardsWithPurchases'][number]

function PurchasesByCardView({
  memberId,
  cardsWithPurchases,
  isPublic = false,
  extraCards = [],
}: {
  memberId: string
  cardsWithPurchases: CardWithPurchases[]
  isPublic?: boolean
  /** Cards rendered after the credit cards in the same carousel (e.g. fixed expenses). */
  extraCards?: ReactNode[]
}) {
  const sortedCards = useMemo(
    () => cardsWithPurchases.slice().sort((a, b) => a.card.dueDay - b.card.dueDay),
    [cardsWithPurchases],
  )

  if (!cardsWithPurchases.length && !extraCards.length) {
    return (
      <Empty className="border border-dashed px-2 py-4 md:p-4">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <BanknoteX />
          </EmptyMedia>
          <EmptyTitle>Não há compras ainda</EmptyTitle>
          <EmptyDescription>
            Você não registrou nenhuma <br /> despesa para este membro.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    )
  }

  return (
    <CardRail className="min-h-0 flex-1">
      <div className="flex h-full gap-4 pb-3 after:block after:w-0.5 after:shrink-0 after:content-[''] lg:pb-0 lg:after:hidden">
        {sortedCards.map(cwd => (
          <Card
            key={cwd.card.name}
            className="flex h-full w-xs shrink-0 snap-start flex-col gap-0 md:w-md"
          >
            <CardHeader className="flex shrink-0 items-center justify-between gap-2 border-b">
              <Competence
                cardName={cwd.card.name}
                targetMonth={cwd.card.targetMonth}
                targetYear={cwd.card.targetYear}
              />
              {!isPublic && (
                <MemberPaymentsDialog
                  memberId={memberId}
                  cardId={cwd.card.id}
                  cardName={cwd.card.name}
                  targetMonth={cwd.card.targetMonth}
                  targetYear={cwd.card.targetYear}
                />
              )}
            </CardHeader>

            <CardContent className="min-h-0 flex-1 p-0">
              <ScrollArea className="size-full">
                <div className="w-full px-4 py-4">
                  {cwd.purchases
                    .sort(
                      (a, b) =>
                        new Date(b.purchaseDate).getTime() - new Date(a.purchaseDate).getTime(),
                    )
                    .map(purchase => (
                      <PurchaseItem key={purchase.id} purchase={{ ...purchase, isPublic }} />
                    ))}
                </div>
              </ScrollArea>
            </CardContent>

            <CardFooter className="shrink-0 justify-between gap-4 border-t">
              <div className="flex flex-col">
                <span className="text-sm">Total da compra</span>
                <span className="text-xs text-muted-foreground">{cwd.card.name}</span>
              </div>
              {isPublic ? (
                <span className="text-lg font-semibold text-destructive">
                  {formatPrice(
                    cwd.purchases.reduce((sum, purchase) => sum + purchase.installmentsAmount, 0) /
                      100,
                  )}
                </span>
              ) : (
                <HiddenValue className="h-7 w-24 dark:bg-muted-foreground/20">
                  <span className="text-lg font-semibold text-destructive">
                    {formatPrice(
                      cwd.purchases.reduce(
                        (sum, purchase) => sum + purchase.installmentsAmount,
                        0,
                      ) / 100,
                    )}
                  </span>
                </HiddenValue>
              )}
            </CardFooter>
          </Card>
        ))}
        {extraCards}
      </div>
    </CardRail>
  )
}

export function PurchasesByCard({ memberId }: { memberId: string }) {
  // Non-suspense and declared first: fetches in parallel and never blocks/breaks the card list
  const { items: fixedExpenseItems } = useMemberFixedExpenses(memberId)
  const {
    data: { cardsWithPurchases },
  } = useMemberPurchases(memberId)

  return (
    <PurchasesByCardView
      memberId={memberId}
      cardsWithPurchases={cardsWithPurchases}
      extraCards={fixedExpenseItems.map(item => (
        <MemberFixedExpenseCard
          key={`${item.fixedExpenseId}-${item.installment.number}`}
          item={item}
        />
      ))}
    />
  )
}

export function PublicPurchasesByCard({ memberId }: { memberId: string }) {
  const {
    data: { cardsWithPurchases },
  } = usePublicMemberPurchases(memberId)

  return (
    <PurchasesByCardView memberId={memberId} cardsWithPurchases={cardsWithPurchases} isPublic />
  )
}
