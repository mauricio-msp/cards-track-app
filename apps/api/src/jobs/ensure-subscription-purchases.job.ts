import { and, eq, gte, inArray, lte } from 'drizzle-orm'
import { uuidv7 } from 'uuidv7'

import type { db as Db } from '@/db'
import { findManualClosingsByCards, getOrCreateInvoice } from '@/db/queries/invoices'
import { cards, installments, purchaseMembers, purchases, subscriptions } from '@/db/schema'
import { toDateOnly } from '@/utils/invoice-dates'
import { type ManualClosing, resolveInvoiceCompetence } from '@/utils/resolve-invoice-competence'

type ActiveSubscription = {
  id: string
  cardId: string
  memberId: string
  name: string
  amount: number
  billingDay: number
  card: { dueDay: number; closingOffsetDays: number }
}

type SubscriptionWithMonth = {
  sub: ActiveSubscription
  invoiceMonth: number
  invoiceYear: number
  purchaseDateStr: string
}

/**
 * One charge per active subscription for the current calendar month, dated on its
 * billing day (clamped to the month length) and placed in the invoice that date
 * belongs to — honoring the card's manual closings. A charge after the closing date
 * goes to the next invoice instead of being skipped.
 */
export function planSubscriptionPurchases(
  subs: ActiveSubscription[],
  now: Date,
  closingsByCard: Map<string, ManualClosing[]>,
): SubscriptionWithMonth[] {
  const year = now.getFullYear()
  const month = now.getMonth()
  const lastDayOfMonth = new Date(year, month + 1, 0).getDate()

  return subs.map(sub => {
    const purchaseDate = new Date(year, month, Math.min(sub.billingDay, lastDayOfMonth))
    const { invoiceMonth, invoiceYear } = resolveInvoiceCompetence(
      purchaseDate,
      sub.card,
      closingsByCard.get(sub.cardId) ?? [],
    )
    return { sub, invoiceMonth, invoiceYear, purchaseDateStr: toDateOnly(purchaseDate) }
  })
}

/** Calendar month of `now` as inclusive `YYYY-MM-DD` bounds — one charge per subscription in it. */
export function chargeWindow(now: Date): { start: string; end: string } {
  return {
    start: toDateOnly(new Date(now.getFullYear(), now.getMonth(), 1)),
    end: toDateOnly(new Date(now.getFullYear(), now.getMonth() + 1, 0)),
  }
}

/** Planned charges whose subscription has no purchase dated in the charge window yet. */
export function selectMissingCharges(
  planned: SubscriptionWithMonth[],
  chargedSubIds: Set<string | null>,
): SubscriptionWithMonth[] {
  return planned.filter(p => !chargedSubIds.has(p.sub.id))
}

export async function ensureSubscriptionPurchases(db: typeof Db): Promise<void> {
  const now = new Date()

  // 1. Load all active subscriptions with card info in one query
  const activeSubs = await db
    .select({
      id: subscriptions.id,
      cardId: subscriptions.cardId,
      memberId: subscriptions.memberId,
      name: subscriptions.name,
      amount: subscriptions.amount,
      billingDay: subscriptions.billingDay,
      card: { dueDay: cards.dueDay, closingOffsetDays: cards.closingOffsetDays },
    })
    .from(subscriptions)
    .innerJoin(cards, eq(subscriptions.cardId, cards.id))
    .where(eq(subscriptions.active, true))

  if (activeSubs.length === 0) return

  // 2. Plan this month's charge for each subscription (manual closings per card)
  const cardIds = [...new Set(activeSubs.map(s => s.cardId))]
  const closingsByCard = await findManualClosingsByCards(db, cardIds)
  const planned = planSubscriptionPurchases(activeSubs, now, closingsByCard)

  // 3. Batch check which subscriptions were already charged this calendar month
  //    (dedup by charge date, independent of which invoice the charge landed in)
  const { start, end } = chargeWindow(now)

  const existingPurchases = await db
    .select({ subscriptionId: purchases.subscriptionId })
    .from(purchases)
    .where(
      and(
        inArray(
          purchases.subscriptionId,
          planned.map(p => p.sub.id),
        ),
        gte(purchases.purchaseDate, start),
        lte(purchases.purchaseDate, end),
      ),
    )

  // 4. Create only for subscriptions that are missing a charge
  const subsToCreate = selectMissingCharges(
    planned,
    new Set(existingPurchases.map(r => r.subscriptionId)),
  )

  for (const { sub, invoiceMonth, invoiceYear, purchaseDateStr } of subsToCreate) {
    const invoice = await getOrCreateInvoice(db, {
      cardId: sub.cardId,
      month: invoiceMonth,
      year: invoiceYear,
      dueDay: sub.card.dueDay,
    })

    const purchaseId = uuidv7()
    const [newPurchase] = await db
      .insert(purchases)
      .values({
        id: purchaseId,
        cardId: sub.cardId,
        invoiceId: invoice.id,
        subscriptionId: sub.id,
        description: sub.name,
        category: 'Assinatura',
        purchaseDate: purchaseDateStr,
        installmentsCount: 1,
      })
      .returning()

    const [pm] = await db
      .insert(purchaseMembers)
      .values({
        purchaseId: newPurchase.id,
        memberId: sub.memberId,
        amount: sub.amount,
        installmentAmount: sub.amount,
        startInstallment: 1,
        endInstallment: 1,
      })
      .returning()

    await db.insert(installments).values({
      purchaseMemberId: pm.id,
      invoiceId: invoice.id,
      memberId: sub.memberId,
      number: 1,
      amount: sub.amount,
    })
  }
}
