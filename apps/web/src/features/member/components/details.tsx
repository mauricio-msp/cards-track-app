import { Dot, PencilLine, User, UserStar } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { HiddenValue } from '@/components/ui/hidden-value'
import { Separator } from '@/components/ui/separator'
import { useMemberFixedExpenses } from '@/features/fixed-expenses/hooks/use-fixed-expenses'
import { UpdateMemberForm } from '@/features/member/components/update-member-form'
import { useMember, useMemberPurchases } from '@/features/member/hooks'
import { buildSpendStats, FIXED_EXPENSE_COLOR } from '@/features/member/lib/build-spend-stats'
import { creditCards } from '@/helpers/credit-cards'
import { MONTHS } from '@/helpers/months'
import { formatPrice } from '@/lib/utils'

export function Details({ memberId }: { memberId: string }) {
  const {
    data: { member },
  } = useMember(memberId)

  const {
    data: { cardsWithPurchases },
  } = useMemberPurchases(memberId)

  // Same query as the cards carousel (shared cache); non-suspense, so it never blocks the header
  const { items: fixedExpenseItems } = useMemberFixedExpenses(memberId)

  const allPurchases = cardsWithPurchases.flatMap(cwd => cwd.purchases)
  const totalPurchasesCount = allPurchases.length
  const cardsCount = cardsWithPurchases.length
  const fixedExpensesCount = fixedExpenseItems.length

  const firstCard = cardsWithPurchases[0]
  const competenceText = firstCard
    ? `${MONTHS[firstCard.card.targetMonth]}/${firstCard.card.targetYear}`
    : null

  const { total: totalAmount, stats: cardStats } = buildSpendStats([
    ...cardsWithPurchases.map(cwd => ({
      key: `card-${cwd.card.id}`,
      name: cwd.card.name,
      amount: cwd.purchases.reduce((sum, p) => sum + p.installmentsAmount, 0),
      color: creditCards.find(cc => cc.name.toLowerCase() === cwd.card.name)?.color ?? '#888888',
    })),
    ...fixedExpenseItems.map(item => ({
      key: `fixed-${item.fixedExpenseId}`,
      name: item.name,
      amount: item.installment.amount,
      color: FIXED_EXPENSE_COLOR,
    })),
  ])
  const totalLabel = fixedExpensesCount > 0 ? 'Total do mês' : 'Total de compras'

  return (
    <div className="flex flex-col gap-4 rounded-2xl border bg-card p-4">
      <div className="flex items-start gap-3">
        <div className="grid size-12 shrink-0 place-items-center rounded-full border border-border bg-muted/50">
          {['titular', 'Titular'].includes(member.relationship) ? <UserStar /> : <User />}
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xl font-semibold">{member.name}</span>
            <UpdateMemberForm member={member}>
              <Button
                size="icon-xs"
                variant="outline"
                className="order-2 ml-auto cursor-pointer md:order-1 md:ml-0"
              >
                <PencilLine />
              </Button>
            </UpdateMemberForm>

            <Separator orientation="vertical" className="order-2 hidden h-4! md:block" />

            <Badge variant="outline" className="order-1 md:order-3">
              {member.relationship.toLowerCase()}
            </Badge>
          </div>
          <div className="flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
            <span>
              <strong className="text-foreground">{cardsCount}</strong> cartões
            </span>
            <Dot className="size-4 shrink-0" />
            <span>
              <strong className="text-foreground">{totalPurchasesCount}</strong> compras
            </span>
            {fixedExpensesCount > 0 && (
              <>
                <Dot className="size-4 shrink-0" />
                <span>
                  <strong className="text-foreground">{fixedExpensesCount}</strong>{' '}
                  {fixedExpensesCount === 1 ? 'despesa fixa' : 'despesas fixas'}
                </span>
              </>
            )}
            {competenceText && (
              <>
                <Dot className="size-4 shrink-0" />
                <span className="hidden md:inline">
                  Competência atual <strong className="text-foreground">{competenceText}</strong>
                </span>
                <span className="md:hidden md:font-semibold md:text-foreground">
                  {competenceText}
                </span>
              </>
            )}
          </div>
        </div>

        <div className="hidden shrink-0 flex-col items-end md:flex">
          <span className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            {totalLabel}
          </span>
          <HiddenValue className="h-8 w-36 dark:bg-muted-foreground/20">
            <span className="text-2xl font-semibold text-destructive">
              {formatPrice(totalAmount / 100)}
            </span>
          </HiddenValue>
        </div>
      </div>

      <Separator className="md:hidden" />

      <div className="flex flex-col gap-1 md:hidden">
        <span className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
          {totalLabel}
        </span>
        <HiddenValue className="h-12 w-48 dark:bg-muted-foreground/20">
          <span className="text-5xl font-bold text-destructive">
            {formatPrice(totalAmount / 100)}
          </span>
        </HiddenValue>
      </div>

      {cardStats.length > 0 && (
        <>
          <div className="flex h-1.5 overflow-hidden rounded-full">
            {cardStats.map(stat => (
              <div
                key={stat.key}
                style={{ width: `${stat.percentage}%`, backgroundColor: stat.color }}
                className="h-full"
              />
            ))}
          </div>

          <div className="flex flex-wrap gap-x-4 gap-y-1.5">
            {cardStats.map(stat => (
              <div key={stat.key} className="flex items-center gap-1.5 text-sm">
                <span
                  className="size-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: stat.color }}
                />
                <span>{stat.name}</span>
                <span className="text-muted-foreground">{stat.percentage}%</span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
