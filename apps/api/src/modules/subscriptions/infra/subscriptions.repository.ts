import { and, eq, isNotNull, isNull, sql } from 'drizzle-orm'

import type { db as Db } from '@/db'
import { findManualClosingsByCards, getOrCreateInvoice } from '@/db/queries/invoices'
import {
  cards,
  installments,
  members,
  purchaseMembers,
  purchases,
  subscriptions,
} from '@/db/schema'
import type { PlannedCharge } from '@/modules/subscriptions/domain/charge-plan'
import type {
  ISubscriptionsRepository,
  Subscription,
  SubscriptionForSync,
  SubscriptionRow,
  SubscriptionUpdate,
} from '@/modules/subscriptions/domain/repositories/subscriptions.repository.interface'
import type { CreateSubscriptionInput } from '@/modules/subscriptions/http/dto/subscriptions.dto'
import type { ManualClosing } from '@/utils/resolve-invoice-competence'

/** Category given to every generated subscription charge. */
const SUBSCRIPTION_CATEGORY = 'Assinatura'

export class SubscriptionsRepository implements ISubscriptionsRepository {
  constructor(private readonly db: typeof Db) {}

  async findCardByOwner(cardId: string, userId: string): Promise<{ id: string } | null> {
    const [card] = await this.db
      .select({ id: cards.id })
      .from(cards)
      .where(and(eq(cards.id, cardId), eq(cards.ownerUserId, userId), isNull(cards.deletedAt)))
      .limit(1)
    return card ?? null
  }

  async findActiveMemberById(memberId: string): Promise<{ id: string } | null> {
    const [member] = await this.db
      .select({ id: members.id })
      .from(members)
      .where(and(eq(members.id, memberId), isNull(members.deletedAt)))
      .limit(1)
    return member ?? null
  }

  async findById(id: string, userId: string): Promise<{ id: string; active: boolean } | null> {
    const [sub] = await this.db
      .select({ id: subscriptions.id, active: subscriptions.active })
      .from(subscriptions)
      .where(and(eq(subscriptions.id, id), eq(subscriptions.userId, userId)))
      .limit(1)
    return sub ?? null
  }

  async findAll(userId: string): Promise<SubscriptionRow[]> {
    const rows = await this.db
      .select({
        id: subscriptions.id,
        name: subscriptions.name,
        amount: subscriptions.amount,
        billingDay: subscriptions.billingDay,
        active: subscriptions.active,
        cardId: subscriptions.cardId,
        cardName: cards.name,
        memberId: subscriptions.memberId,
        memberName: members.name,
        createdAt: subscriptions.createdAt,
      })
      .from(subscriptions)
      .innerJoin(cards, eq(subscriptions.cardId, cards.id))
      .innerJoin(members, eq(subscriptions.memberId, members.id))
      .where(eq(subscriptions.userId, userId))
      .orderBy(subscriptions.createdAt)

    return rows.map(r => ({ ...r, createdAt: r.createdAt.toISOString() }))
  }

  async create(data: CreateSubscriptionInput & { userId: string }): Promise<Subscription> {
    const [created] = await this.db
      .insert(subscriptions)
      .values({
        userId: data.userId,
        cardId: data.cardId,
        memberId: data.memberId,
        name: data.name,
        amount: data.amount,
        billingDay: data.billingDay,
      })
      .returning()
    return { ...created, createdAt: created.createdAt.toISOString() }
  }

  async update(id: string, data: SubscriptionUpdate): Promise<void> {
    await this.db.update(subscriptions).set(data).where(eq(subscriptions.id, id))
  }

  async deactivate(id: string): Promise<void> {
    await this.db
      .update(subscriptions)
      .set({ active: false, deletedAt: new Date() })
      .where(eq(subscriptions.id, id))
  }

  async findActiveForSync(userId?: string): Promise<SubscriptionForSync[]> {
    // Purchases created before billing_period existed fall back to their date's month.
    const lastCharges = this.db
      .select({
        subscriptionId: purchases.subscriptionId,
        lastChargedPeriod:
          sql<string>`max(coalesce(${purchases.billingPeriod}, to_char(${purchases.purchaseDate}, 'YYYY-MM')))`.as(
            'last_charged_period',
          ),
      })
      .from(purchases)
      .where(isNotNull(purchases.subscriptionId))
      .groupBy(purchases.subscriptionId)
      .as('last_charges')

    return this.db
      .select({
        id: subscriptions.id,
        userId: subscriptions.userId,
        cardId: subscriptions.cardId,
        memberId: subscriptions.memberId,
        name: subscriptions.name,
        amount: subscriptions.amount,
        billingDay: subscriptions.billingDay,
        activeSince: subscriptions.activeSince,
        lastChargedPeriod: lastCharges.lastChargedPeriod,
        card: { dueDay: cards.dueDay, closingOffsetDays: cards.closingOffsetDays },
      })
      .from(subscriptions)
      .innerJoin(cards, and(eq(subscriptions.cardId, cards.id), isNull(cards.deletedAt)))
      .innerJoin(members, and(eq(subscriptions.memberId, members.id), isNull(members.deletedAt)))
      .leftJoin(lastCharges, eq(lastCharges.subscriptionId, subscriptions.id))
      .where(
        and(
          eq(subscriptions.active, true),
          isNull(subscriptions.deletedAt),
          userId ? eq(subscriptions.userId, userId) : undefined,
        ),
      )
  }

  findManualClosingsByCards(cardIds: string[]): Promise<Map<string, ManualClosing[]>> {
    return findManualClosingsByCards(this.db, cardIds)
  }

  async insertCharge(sub: SubscriptionForSync, charge: PlannedCharge): Promise<boolean> {
    return this.db.transaction(async tx => {
      const invoice = await getOrCreateInvoice(tx, {
        cardId: sub.cardId,
        month: charge.invoiceMonth,
        year: charge.invoiceYear,
        dueDay: sub.card.dueDay,
      })

      // The unique (subscription_id, billing_period) index makes concurrent syncs safe:
      // the loser inserts nothing and skips the split and installment below.
      const [purchase] = await tx
        .insert(purchases)
        .values({
          cardId: sub.cardId,
          invoiceId: invoice.id,
          subscriptionId: sub.id,
          billingPeriod: charge.period,
          description: sub.name,
          category: SUBSCRIPTION_CATEGORY,
          purchaseDate: charge.chargeDate,
          installmentsCount: 1,
        })
        .onConflictDoNothing({ target: [purchases.subscriptionId, purchases.billingPeriod] })
        .returning({ id: purchases.id })

      if (!purchase) return false

      const [pm] = await tx
        .insert(purchaseMembers)
        .values({
          purchaseId: purchase.id,
          memberId: sub.memberId,
          amount: sub.amount,
          installmentAmount: sub.amount,
          startInstallment: 1,
          endInstallment: 1,
        })
        .returning({ id: purchaseMembers.id })

      await tx.insert(installments).values({
        purchaseMemberId: pm.id,
        invoiceId: invoice.id,
        memberId: sub.memberId,
        number: 1,
        amount: sub.amount,
      })

      return true
    })
  }
}
