import { useSearch } from '@tanstack/react-router'
import type { LucideIcon } from 'lucide-react'
import { BadgePlus, BanknoteX, Dot, History, Zap } from 'lucide-react'
import React, { type ReactNode, Suspense, useMemo } from 'react'

import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { HiddenValue } from '@/components/ui/hidden-value'
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { Competence } from '@/features/credit-card/components/competence'
import { MemberFixedExpenseCard } from '@/features/fixed-expenses/components/member-fixed-expense-card'
import { useMemberFixedExpenses } from '@/features/fixed-expenses/hooks/use-fixed-expenses'
import { MemberCoveragesDialog } from '@/features/member-coverages/components/member-coverages-dialog'
import { MemberPaymentsDialog } from '@/features/member-payments/components/member-payments-dialog'
import { useMemberPayments } from '@/features/member-payments/hooks/use-member-payments'
import { useMemberPurchases } from '@/features/member/hooks/use-member-purchases'
import { usePublicMemberPurchases } from '@/features/member/hooks/use-public-member-purchases'
import { formatPrice, isPastPeriod } from '@/lib/utils'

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
      className="py-4 px-2 grid grid-cols-[1fr_auto] gap-x-4 gap-y-0.5 dark:bg-background bg-muted not-last:mb-2 rounded-xl border border-accent"
    >
      <div className="flex items-center gap-2 min-w-0">
        <Tooltip>
          <TooltipTrigger render={<p ref={descRef} className="text-sm text-primary truncate" />}>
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

      <div className="text-right self-center">
        {purchase.isPublic ? (
          <p className="text-sm font-semibold">{formatPrice(purchase.installmentsAmount / 100)}</p>
        ) : (
          <HiddenValue className="w-20 h-5 dark:bg-muted-foreground/20 ml-auto">
            <p className="text-sm font-semibold">
              {formatPrice(purchase.installmentsAmount / 100)}
            </p>
          </HiddenValue>
        )}
      </div>

      <div className="text-xs text-muted-foreground flex items-center flex-wrap gap-x-0.5 gap-y-0">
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

      <div className="text-right self-center">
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

function CoverageButton({
  memberId,
  cardId,
  cardName,
  targetMonth,
  targetYear,
  defaultOpen,
  coverageTargetMonth,
  coverageTargetYear,
}: {
  memberId: string
  cardId: string
  cardName: string
  targetMonth: number
  targetYear: number
  defaultOpen?: boolean
  coverageTargetMonth?: number
  coverageTargetYear?: number
}) {
  const dialogMonth =
    defaultOpen && coverageTargetMonth !== undefined ? coverageTargetMonth : targetMonth
  const dialogYear =
    defaultOpen && coverageTargetYear !== undefined ? coverageTargetYear : targetYear
  const { data } = useMemberPayments({ memberId, cardId, targetMonth, targetYear })
  const prefill =
    data.remaining > 0 && !isPastPeriod(targetMonth, targetYear) ? data.remaining : undefined
  return (
    <MemberCoveragesDialog
      memberId={memberId}
      cardId={cardId}
      cardName={cardName}
      targetMonth={dialogMonth}
      targetYear={dialogYear}
      prefillAmountCents={prefill}
      defaultOpen={defaultOpen}
    />
  )
}

type CardWithPurchases = ReturnType<typeof useMemberPurchases>['data']['cardsWithPurchases'][number]

function PurchasesByCardView({
  memberId,
  cardsWithPurchases,
  isPublic = false,
  coverageParams,
  extraCards = [],
}: {
  memberId: string
  cardsWithPurchases: CardWithPurchases[]
  isPublic?: boolean
  coverageParams?: { cardId: string; month: number; year: number }
  /** Cards rendered after the credit cards in the same carousel (e.g. fixed expenses). */
  extraCards?: ReactNode[]
}) {
  const sortedCards = useMemo(
    () => cardsWithPurchases.slice().sort((a, b) => a.card.dueDay - b.card.dueDay),
    [cardsWithPurchases],
  )

  if (!cardsWithPurchases.length && !extraCards.length) {
    return (
      <Empty className="px-2 py-4 border border-dashed md:p-4">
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
    <ScrollArea
      className="flex-1 min-h-0 -mx-4 sm:mx-0"
      viewportClassName="px-4 scroll-px-4 lg:px-0 lg:scroll-px-0 snap-x snap-mandatory lg:snap-none"
    >
      <div className="flex h-full gap-4 pb-3 lg:pb-0 after:content-[''] after:block after:w-0.5 after:shrink-0 lg:after:hidden">
        {sortedCards.map(cwd => (
          <Card
            key={cwd.card.name}
            className="w-xs md:w-md shrink-0 flex flex-col h-full gap-0 snap-start"
          >
            <CardHeader className="flex items-center gap-2 shrink-0 border-b justify-between">
              <Competence
                cardName={cwd.card.name}
                targetMonth={cwd.card.targetMonth}
                targetYear={cwd.card.targetYear}
              />
              {!isPublic && (
                <div className="flex items-center gap-1">
                  <MemberPaymentsDialog
                    memberId={memberId}
                    cardId={cwd.card.id}
                    cardName={cwd.card.name}
                    targetMonth={cwd.card.targetMonth}
                    targetYear={cwd.card.targetYear}
                  />
                  <Suspense fallback={null}>
                    <CoverageButton
                      memberId={memberId}
                      cardId={cwd.card.id}
                      cardName={cwd.card.name}
                      targetMonth={cwd.card.targetMonth}
                      targetYear={cwd.card.targetYear}
                      defaultOpen={coverageParams?.cardId === cwd.card.id}
                      coverageTargetMonth={
                        coverageParams?.cardId === cwd.card.id ? coverageParams.month : undefined
                      }
                      coverageTargetYear={
                        coverageParams?.cardId === cwd.card.id ? coverageParams.year : undefined
                      }
                    />
                  </Suspense>
                </div>
              )}
            </CardHeader>

            <CardContent className="flex-1 min-h-0 p-0">
              <ScrollArea className="size-full">
                <div className="px-4 py-4 w-full">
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

            <CardFooter className="border-t gap-4 justify-between shrink-0">
              <div className="flex flex-col">
                <span className="text-sm">Total da compra</span>
                <span className="text-xs text-muted-foreground">{cwd.card.name}</span>
              </div>
              {isPublic ? (
                <span className="text-lg text-destructive font-semibold">
                  {formatPrice(
                    cwd.purchases.reduce((sum, purchase) => sum + purchase.installmentsAmount, 0) /
                      100,
                  )}
                </span>
              ) : (
                <HiddenValue className="w-24 h-7 dark:bg-muted-foreground/20">
                  <span className="text-lg text-destructive font-semibold">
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

      <ScrollBar orientation="horizontal" />
    </ScrollArea>
  )
}

export function PurchasesByCard({ memberId }: { memberId: string }) {
  // Non-suspense and declared first: fetches in parallel and never blocks/breaks the card list
  const { items: fixedExpenseItems } = useMemberFixedExpenses(memberId)
  const {
    data: { cardsWithPurchases },
  } = useMemberPurchases(memberId)

  const { coverageCardId, coverageMonth, coverageYear } = useSearch({
    from: '/_app/members/$id',
  })

  const coverageParams =
    coverageCardId && coverageMonth !== undefined && coverageYear !== undefined
      ? { cardId: coverageCardId, month: coverageMonth, year: coverageYear }
      : undefined

  return (
    <PurchasesByCardView
      memberId={memberId}
      cardsWithPurchases={cardsWithPurchases}
      coverageParams={coverageParams}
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
