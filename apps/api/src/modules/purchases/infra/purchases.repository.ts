import { and, eq, inArray, isNotNull, isNull, sql } from 'drizzle-orm'

import type { db as Db } from '@/db'
import {
  findInvoiceBalance,
  findManualClosings,
  findPaymentsTotalFromPeriod,
  getOrCreateInvoice,
} from '@/db/queries/invoices'
import {
  cards,
  installments,
  invoices,
  members,
  purchaseMembers,
  purchases,
  subscriptions,
} from '@/db/schema'
import { groupPurchaseByRecurrence } from '@/modules/purchases/domain/purchase-plan'
import type {
  AnticipatedInstallment,
  FutureInstallment,
  IPurchasesRepository,
  PaidInstallmentAmount,
  PurchaseCard,
  PurchaseCreateResult,
  PurchaseDeleteTarget,
  PurchaseEditChanges,
  PurchaseForEdit,
  PurchaseMemberDeleteTarget,
  PurchaseMemberWithCard,
  RevertAnticipationsResult,
} from '@/modules/purchases/domain/repositories/purchases.repository.interface'
import type { CreatePurchaseInput } from '@/modules/purchases/http/dto/purchases.dto'
import { insertPurchaseMembers } from '@/modules/purchases/infra/insert-purchase-members'
import { billingPeriodOf } from '@/modules/subscriptions/domain/charge-plan'
import { installmentDiscount } from '@/utils/installment-discount'
import type { InvoiceBalance } from '@/utils/invoice-credit'
import { type InvoicePeriod, toDateOnly } from '@/utils/invoice-dates'
import type { ManualClosing } from '@/utils/resolve-invoice-competence'

export class PurchasesRepository implements IPurchasesRepository {
  constructor(private readonly db: typeof Db) {}

  async findCardByOwner(cardId: string, userId: string): Promise<PurchaseCard | null> {
    const [card] = await this.db
      .select({
        id: cards.id,
        limit: cards.limit,
        closingOffsetDays: cards.closingOffsetDays,
        dueDay: cards.dueDay,
      })
      .from(cards)
      .where(and(eq(cards.id, cardId), eq(cards.ownerUserId, userId), isNull(cards.deletedAt)))
    return card ?? null
  }

  async findActiveMembers(memberIds: string[]): Promise<{ id: string }[]> {
    return this.db
      .select({ id: members.id })
      .from(members)
      .where(and(inArray(members.id, memberIds), isNull(members.deletedAt)))
  }

  findManualClosings(cardId: string): Promise<ManualClosing[]> {
    return findManualClosings(this.db, cardId)
  }

  getPaymentsTotalFromPeriod(cardId: string, month: number, year: number): Promise<number> {
    return findPaymentsTotalFromPeriod(this.db, cardId, month, year)
  }

  async getTotalUnpaid(cardId: string, targetMonth: number, targetYear: number): Promise<number> {
    const [result] = await this.db
      .select({ total: sql<number>`COALESCE(SUM(${installments.amount}), 0)`.mapWith(Number) })
      .from(installments)
      .innerJoin(invoices, eq(installments.invoiceId, invoices.id))
      .innerJoin(purchaseMembers, eq(installments.purchaseMemberId, purchaseMembers.id))
      .innerJoin(
        purchases,
        and(
          eq(purchaseMembers.purchaseId, purchases.id),
          eq(purchases.cardId, cardId),
          // loans are billed on the card but do not consume its limit
          eq(purchases.kind, 'purchase'),
        ),
      )
      .where(
        sql`(${invoices.year} > ${targetYear} OR (${invoices.year} = ${targetYear} AND ${invoices.month} >= ${targetMonth}))`,
      )
    return result?.total ?? 0
  }

  async createPurchase(
    data: CreatePurchaseInput,
    card: PurchaseCard,
    invoiceMonth: number,
    invoiceYear: number,
    purchaseDateResetHours: Date,
    userId: string,
  ): Promise<PurchaseCreateResult> {
    const { cardId, description, category, installmentsCount, billingDay, kind } = data
    const recurring = !!(data.isRecurring && billingDay)
    const firstInvoice = { month: invoiceMonth, year: invoiceYear }
    const purchaseDate = toDateOnly(purchaseDateResetHours)
    const groups = groupPurchaseByRecurrence({
      members: data.members,
      installmentsCount,
      recurring,
    })

    return this.db.transaction(async tx => {
      const invoice = await getOrCreateInvoice(tx, {
        cardId,
        month: invoiceMonth,
        year: invoiceYear,
        dueDay: card.dueDay,
      })

      const results: PurchaseCreateResult[] = []
      for (const group of groups) {
        let subscriptionId: string | null = null
        if (group.subscription && billingDay) {
          const [sub] = await tx
            .insert(subscriptions)
            .values({
              userId,
              cardId,
              memberId: group.subscription.memberId,
              name: description,
              amount: group.subscription.amount,
              billingDay,
              // Active from the purchase date, so a backdated registration still gets
              // the months between it and today charged by the sync.
              activeSince: purchaseDateResetHours,
            })
            .returning({ id: subscriptions.id })
          subscriptionId = sub.id
        }

        const [purchase] = await tx
          .insert(purchases)
          .values({
            cardId,
            invoiceId: invoice.id,
            subscriptionId,
            // This purchase is the subscription's charge for the purchase month.
            billingPeriod: subscriptionId ? billingPeriodOf(purchaseDateResetHours) : null,
            description,
            category: category ?? null,
            purchaseDate,
            installmentsCount,
            kind,
          })
          .returning()

        const shares = await insertPurchaseMembers(tx, {
          purchaseId: purchase.id,
          cardId,
          dueDay: card.dueDay,
          firstInvoice,
          installmentsCount,
          members: group.members,
        })

        results.push({
          purchaseId: purchase.id,
          cardId: purchase.cardId,
          description: purchase.description,
          category: purchase.category,
          purchaseDate: purchase.purchaseDate,
          installmentsCount: purchase.installmentsCount,
          kind: purchase.kind,
          members: shares.map(share => ({
            purchaseMemberId: share.purchaseMemberId,
            memberId: share.memberId,
            amount: share.amount,
            installmentAmount: share.installmentAmount,
            startInstallment: share.startInstallment,
            endInstallment: share.endInstallment,
          })),
        })
      }

      // A recurring registration with several members creates one purchase per member;
      // the response keeps its single-purchase shape and reports the first one.
      return results[0]
    })
  }

  async findPurchaseMemberByIdAndOwner(
    pmId: string,
    userId: string,
  ): Promise<PurchaseDeleteTarget | null> {
    const [row] = await this.db
      .select({ purchaseId: purchaseMembers.purchaseId, subscriptionId: purchases.subscriptionId })
      .from(purchaseMembers)
      .innerJoin(purchases, eq(purchaseMembers.purchaseId, purchases.id))
      .innerJoin(cards, and(eq(purchases.cardId, cards.id), eq(cards.ownerUserId, userId)))
      .where(eq(purchaseMembers.id, pmId))
      .limit(1)
    return row ?? null
  }

  async deletePurchase(purchaseId: string): Promise<void> {
    await this.db.delete(purchases).where(eq(purchases.id, purchaseId))
  }

  async findPurchaseMemberByIdMemberAndOwner(
    pmId: string,
    memberId: string,
    userId: string,
  ): Promise<PurchaseMemberDeleteTarget | null> {
    const [row] = await this.db
      .select({ id: purchaseMembers.id, subscriptionId: purchases.subscriptionId })
      .from(purchaseMembers)
      .innerJoin(purchases, eq(purchaseMembers.purchaseId, purchases.id))
      .innerJoin(cards, and(eq(purchases.cardId, cards.id), eq(cards.ownerUserId, userId)))
      .where(and(eq(purchaseMembers.id, pmId), eq(purchaseMembers.memberId, memberId)))
      .limit(1)
    return row ?? null
  }

  async deletePurchaseMember(pmId: string): Promise<void> {
    await this.db.delete(purchaseMembers).where(eq(purchaseMembers.id, pmId))
  }

  async findPurchaseMemberWithCard(
    pmId: string,
    userId: string,
  ): Promise<PurchaseMemberWithCard | null> {
    const [row] = await this.db
      .select({
        id: purchaseMembers.id,
        purchaseId: purchaseMembers.purchaseId,
        cardId: purchases.cardId,
        memberId: purchaseMembers.memberId,
        installmentsCount: purchases.installmentsCount,
        installmentAmount: purchaseMembers.installmentAmount,
        anticipatedAt: purchaseMembers.anticipatedAt,
        card: {
          dueDay: cards.dueDay,
          closingOffsetDays: cards.closingOffsetDays,
          anticipationMode: cards.anticipationMode,
        },
      })
      .from(purchaseMembers)
      .innerJoin(purchases, eq(purchaseMembers.purchaseId, purchases.id))
      .innerJoin(cards, and(eq(purchases.cardId, cards.id), eq(cards.ownerUserId, userId)))
      .where(eq(purchaseMembers.id, pmId))
      .limit(1)
    return row ?? null
  }

  async countPurchaseMembers(purchaseId: string): Promise<number> {
    const [{ count }] = await this.db
      .select({ count: sql<number>`COUNT(*)`.mapWith(Number) })
      .from(purchaseMembers)
      .where(eq(purchaseMembers.purchaseId, purchaseId))
    return count
  }

  async findUnpaidFutureInstallments(
    pmId: string,
    currentMonth: number,
    currentYear: number,
  ): Promise<FutureInstallment[]> {
    return this.db
      .select({ id: installments.id, number: installments.number, amount: installments.amount })
      .from(installments)
      .innerJoin(invoices, eq(installments.invoiceId, invoices.id))
      .where(
        and(
          eq(installments.purchaseMemberId, pmId),
          isNull(installments.paidAt),
          // strictly after the current open invoice period
          sql`(${invoices.year} > ${currentYear} OR (${invoices.year} = ${currentYear} AND ${invoices.month} > ${currentMonth}))`,
        ),
      )
      .orderBy(installments.number)
  }

  async relocateInstallmentsToCurrentInvoice(params: {
    purchaseMemberId: string
    installmentIds: string[]
    cardId: string
    invoiceMonth: number
    invoiceYear: number
    dueDay: number
    paidAmounts?: PaidInstallmentAmount[]
  }): Promise<void> {
    const { purchaseMemberId, installmentIds, cardId, invoiceMonth, invoiceYear, dueDay } = params
    const { paidAmounts } = params
    if (installmentIds.length === 0) return

    await this.db.transaction(async tx => {
      const inv = await getOrCreateInvoice(tx, {
        cardId,
        month: invoiceMonth,
        year: invoiceYear,
        dueDay,
      })

      // Re-point each selected installment to the current invoice, preserving its
      // origin so the move is reversible. Do not touch already-anticipated rows' origin.
      const moved = await tx
        .update(installments)
        .set({
          invoiceId: inv.id,
          originalInvoiceId: sql`COALESCE(${installments.originalInvoiceId}, ${installments.invoiceId})`,
          anticipatedAt: new Date(),
        })
        .where(inArray(installments.id, installmentIds))
        .returning({ id: installments.id, amount: installments.amount })

      if (!paidAmounts || paidAmounts.length === 0) return

      // Discounted anticipation: keep the full value in original_amount (first write
      // wins) and charge the paid split instead.
      const paidIds = new Set(paidAmounts.map(p => p.id))
      const currentTotal = moved
        .filter(row => paidIds.has(row.id))
        .reduce((sum, row) => sum + row.amount, 0)
      const paidTotal = paidAmounts.reduce((sum, row) => sum + row.amount, 0)

      for (const { id, amount } of paidAmounts) {
        await tx
          .update(installments)
          .set({
            originalAmount: sql`COALESCE(${installments.originalAmount}, ${installments.amount})`,
            amount,
          })
          .where(eq(installments.id, id))
      }

      const discount = currentTotal - paidTotal
      if (discount !== 0) {
        await tx
          .update(purchaseMembers)
          .set({ amount: sql`${purchaseMembers.amount} - ${discount}` })
          .where(eq(purchaseMembers.id, purchaseMemberId))
      }
    })
  }

  async markPurchaseMemberAnticipated(pmId: string): Promise<void> {
    await this.db
      .update(purchaseMembers)
      .set({ anticipatedAt: new Date() })
      .where(eq(purchaseMembers.id, pmId))
  }

  async findPurchaseForEdit(pmId: string, userId: string): Promise<PurchaseForEdit | null> {
    const [header] = await this.db
      .select({
        purchaseId: purchases.id,
        cardId: purchases.cardId,
        card: { dueDay: cards.dueDay, closingOffsetDays: cards.closingOffsetDays },
        description: purchases.description,
        category: purchases.category,
        purchaseDate: purchases.purchaseDate,
        installmentsCount: purchases.installmentsCount,
        kind: purchases.kind,
        firstInvoice: { month: invoices.month, year: invoices.year },
        subscriptionId: purchases.subscriptionId,
        subscriptionAmount: subscriptions.amount,
      })
      .from(purchaseMembers)
      .innerJoin(purchases, eq(purchaseMembers.purchaseId, purchases.id))
      .innerJoin(cards, and(eq(purchases.cardId, cards.id), eq(cards.ownerUserId, userId)))
      .innerJoin(invoices, eq(purchases.invoiceId, invoices.id))
      // Only an active subscription can still be adjusted from one of its charges.
      .leftJoin(
        subscriptions,
        and(
          eq(purchases.subscriptionId, subscriptions.id),
          eq(subscriptions.active, true),
          isNull(subscriptions.deletedAt),
        ),
      )
      .where(eq(purchaseMembers.id, pmId))
      .limit(1)
    if (!header) return null

    const memberRows = await this.db
      .select({
        purchaseMemberId: purchaseMembers.id,
        memberId: purchaseMembers.memberId,
        name: members.name,
        amount: purchaseMembers.amount,
        installmentAmount: purchaseMembers.installmentAmount,
        startInstallment: purchaseMembers.startInstallment,
        endInstallment: purchaseMembers.endInstallment,
        anticipatedAt: purchaseMembers.anticipatedAt,
      })
      .from(purchaseMembers)
      .innerJoin(members, eq(purchaseMembers.memberId, members.id))
      .where(eq(purchaseMembers.purchaseId, header.purchaseId))
      .orderBy(purchaseMembers.createdAt)

    const installmentRows =
      memberRows.length === 0
        ? []
        : await this.db
            .select({
              amount: installments.amount,
              paidAt: installments.paidAt,
              anticipatedAt: installments.anticipatedAt,
              month: invoices.month,
              year: invoices.year,
              invoiceClosedAt: invoices.closedAt,
            })
            .from(installments)
            .innerJoin(invoices, eq(installments.invoiceId, invoices.id))
            .where(
              inArray(
                installments.purchaseMemberId,
                memberRows.map(m => m.purchaseMemberId),
              ),
            )

    return {
      ...header,
      members: memberRows.map(m => ({
        ...m,
        endInstallment: m.endInstallment ?? header.installmentsCount,
      })),
      installments: installmentRows,
    }
  }

  findInvoiceBalance(cardId: string, period: InvoicePeriod): Promise<InvoiceBalance> {
    return findInvoiceBalance(this.db, cardId, period)
  }

  async applyPurchaseEdit({
    purchaseId,
    description,
    category,
    rebuild,
    subscription,
  }: PurchaseEditChanges): Promise<void> {
    await this.db.transaction(async tx => {
      if (!rebuild) {
        await tx
          .update(purchases)
          .set({ description, category })
          .where(eq(purchases.id, purchaseId))
      } else {
        const invoice = await getOrCreateInvoice(tx, {
          cardId: rebuild.cardId,
          month: rebuild.firstInvoice.month,
          year: rebuild.firstInvoice.year,
          dueDay: rebuild.dueDay,
        })
        // billing_period is kept: a subscription charge stays the charge of its period.
        await tx
          .update(purchases)
          .set({
            description,
            category,
            purchaseDate: rebuild.purchaseDate,
            installmentsCount: rebuild.installmentsCount,
            invoiceId: invoice.id,
          })
          .where(eq(purchases.id, purchaseId))

        const oldSplits = tx
          .select({ id: purchaseMembers.id })
          .from(purchaseMembers)
          .where(eq(purchaseMembers.purchaseId, purchaseId))
        // installments.purchase_member_id has no FK: delete them explicitly, no orphans.
        await tx.delete(installments).where(inArray(installments.purchaseMemberId, oldSplits))
        await tx.delete(purchaseMembers).where(eq(purchaseMembers.purchaseId, purchaseId))

        await insertPurchaseMembers(tx, {
          purchaseId,
          cardId: rebuild.cardId,
          dueDay: rebuild.dueDay,
          firstInvoice: rebuild.firstInvoice,
          installmentsCount: rebuild.installmentsCount,
          members: rebuild.members,
        })
      }

      if (subscription) {
        await tx
          .update(subscriptions)
          .set({ amount: subscription.amount })
          .where(eq(subscriptions.id, subscription.id))
      }
    })
  }

  async findAnticipatedInstallments(pmId: string): Promise<AnticipatedInstallment[]> {
    return this.db
      .select({
        id: installments.id,
        amount: installments.amount,
        originalAmount: installments.originalAmount,
        paidAt: installments.paidAt,
        invoiceMonth: invoices.month,
        invoiceYear: invoices.year,
      })
      .from(installments)
      .innerJoin(invoices, eq(installments.invoiceId, invoices.id))
      .where(
        and(
          eq(installments.purchaseMemberId, pmId),
          isNotNull(installments.anticipatedAt),
          // only rows whose origin is known can be sent back
          isNotNull(installments.originalInvoiceId),
        ),
      )
  }

  async revertPurchaseMemberAnticipations(pmId: string): Promise<RevertAnticipationsResult> {
    return this.db.transaction(async tx => {
      // Lock the rows to revert so a concurrent revert (double click / retry) waits and
      // then sees nothing left — the member's discount is given back exactly once.
      // Old values must be read here: RETURNING only sees the updated ones.
      const rows = await tx
        .select({
          id: installments.id,
          amount: installments.amount,
          originalAmount: installments.originalAmount,
        })
        .from(installments)
        .where(
          and(
            eq(installments.purchaseMemberId, pmId),
            isNotNull(installments.anticipatedAt),
            isNotNull(installments.originalInvoiceId),
            isNull(installments.paidAt),
          ),
        )
        .for('update')

      if (rows.length > 0) {
        // Send each anticipated installment back to the invoice it came from, at its full value.
        await tx
          .update(installments)
          .set({
            invoiceId: sql`${installments.originalInvoiceId}`,
            amount: sql`COALESCE(${installments.originalAmount}, ${installments.amount})`,
            originalAmount: null,
            anticipatedAt: null,
            originalInvoiceId: null,
          })
          .where(
            inArray(
              installments.id,
              rows.map(r => r.id),
            ),
          )
      }

      const discount = rows.reduce(
        (sum, r) => sum + installmentDiscount(r.amount, r.originalAmount),
        0,
      )

      await tx
        .update(purchaseMembers)
        .set({
          anticipatedAt: null,
          anticipateFromInstallment: null,
          // give back the discount taken off the member's total at anticipation time
          ...(discount > 0 ? { amount: sql`${purchaseMembers.amount} + ${discount}` } : {}),
        })
        .where(eq(purchaseMembers.id, pmId))

      return {
        count: rows.length,
        restoredAmount: rows.reduce((sum, r) => sum + (r.originalAmount ?? r.amount), 0),
      }
    })
  }
}
