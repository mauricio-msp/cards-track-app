import { and, eq, inArray, isNotNull, isNull, sql } from 'drizzle-orm'

import type { db as Db } from '@/db'
import {
  findInvoiceBalance,
  findInvoiceGrossTotal,
  findManualClosings,
  findPaymentsTotalFromPeriod,
} from '@/db/queries/invoices'
import {
  cards,
  installments,
  invoices,
  memberCoverages,
  memberPayments,
  members,
  purchaseMembers,
  purchases,
  subscriptions,
} from '@/db/schema'
import type {
  CardPurchase,
  CardPurchaseMember,
  ICardsRepository,
  InvoiceSnapshot,
  MemberPaymentSummary,
} from '@/modules/cards/domain/repositories/cards.repository.interface'
import type {
  Card,
  CardSummary,
  CreateCardInput,
  UpdateCardInput,
} from '@/modules/cards/http/dto/cards.dto'
import { installmentDiscount } from '@/utils/installment-discount'
import {
  computeElapsedInstallments,
  computeRemainingInstallments,
} from '@/utils/installment-progress'
import { type ManualClosing, resolveInvoiceCompetence } from '@/utils/resolve-invoice-competence'

type PurchaseRow = {
  pm: typeof purchaseMembers.$inferSelect
  purchase: typeof purchases.$inferSelect
  member: typeof members.$inferSelect
  installment: typeof installments.$inferSelect
  anticipatedEarlierCount: number
}

export class CardsRepository implements ICardsRepository {
  constructor(private readonly db: typeof Db) {}

  async findById(id: string, userId: string): Promise<Card | null> {
    const [card] = await this.db
      .select()
      .from(cards)
      .where(and(eq(cards.id, id), eq(cards.ownerUserId, userId), isNull(cards.deletedAt)))
      .limit(1)

    return card ?? null
  }

  async findAll(userId: string): Promise<CardSummary[]> {
    return this.db
      .select({
        id: cards.id,
        name: cards.name,
        limit: cards.limit,
        closingOffsetDays: cards.closingOffsetDays,
        dueDay: cards.dueDay,
        anticipationMode: cards.anticipationMode,
      })
      .from(cards)
      .where(and(eq(cards.ownerUserId, userId), isNull(cards.deletedAt)))
  }

  async create(userId: string, data: CreateCardInput): Promise<Card> {
    const [card] = await this.db
      .insert(cards)
      .values({
        name: data.name,
        limit: data.limit,
        closingOffsetDays: data.closingOffsetDays,
        dueDay: data.dueDay,
        anticipationMode: data.anticipationMode,
        ownerUserId: userId,
      })
      .returning()

    return card
  }

  async update(id: string, data: UpdateCardInput): Promise<void> {
    await this.db
      .update(cards)
      .set({
        limit: data.limit,
        closingOffsetDays: data.closingOffsetDays,
        dueDay: data.dueDay,
        anticipationMode: data.anticipationMode,
      })
      .where(eq(cards.id, id))
  }

  async softDelete(id: string): Promise<void> {
    await this.db.transaction(async tx => {
      // Subscriptions would keep billing an archived card; the purchases they generated
      // stay as history (purchases.subscription_id is ON DELETE SET NULL)
      await tx.delete(subscriptions).where(eq(subscriptions.cardId, id))
      await tx.update(cards).set({ deletedAt: new Date() }).where(eq(cards.id, id))
    })
  }

  async hasInstallmentsFromPeriod(cardId: string, month: number, year: number): Promise<boolean> {
    const [check] = await this.db
      .select({ id: installments.id })
      .from(installments)
      .innerJoin(invoices, eq(installments.invoiceId, invoices.id))
      .where(
        and(
          eq(invoices.cardId, cardId),
          sql`(${invoices.year} > ${year} OR (${invoices.year} = ${year} AND ${invoices.month} >= ${month}))`,
        ),
      )
      .limit(1)

    return !!check
  }

  async findPurchases(
    cardId: string,
    card: Pick<Card, 'dueDay' | 'closingOffsetDays' | 'anticipationMode'>,
    targetMonth: number,
    targetYear: number,
  ): Promise<CardPurchase[]> {
    const rows = await this.db
      .select({
        pm: purchaseMembers,
        purchase: purchases,
        member: members,
        installment: installments,
        anticipatedEarlierCount: sql<number>`(
          SELECT COUNT(*) FROM ${installments} i2
          JOIN ${invoices} inv2 ON inv2.id = i2.invoice_id
          WHERE i2.purchase_member_id = ${purchaseMembers.id}
            AND i2.anticipated_at IS NOT NULL
            AND (inv2.year < ${targetYear} OR (inv2.year = ${targetYear} AND inv2.month < ${targetMonth}))
        )`.mapWith(Number),
      })
      .from(installments)
      .innerJoin(invoices, eq(installments.invoiceId, invoices.id))
      .innerJoin(
        purchaseMembers,
        and(
          eq(installments.purchaseMemberId, purchaseMembers.id),
          sql`${installments.number} >= ${purchaseMembers.startInstallment}`,
        ),
      )
      .innerJoin(
        purchases,
        and(
          eq(purchaseMembers.purchaseId, purchases.id),
          sql`${installments.number} <= COALESCE(${purchaseMembers.endInstallment}, ${purchases.installmentsCount})`,
        ),
      )
      .innerJoin(members, eq(purchaseMembers.memberId, members.id))
      .where(
        and(
          eq(invoices.cardId, cardId),
          eq(invoices.month, targetMonth),
          eq(invoices.year, targetYear),
        ),
      )
      .orderBy(installments.number)

    const manualClosings = await findManualClosings(this.db, cardId)
    return this.mapPurchaseRows(rows, targetMonth, targetYear, card, manualClosings)
  }

  async findTotalAmountUsed(
    cardId: string,
    targetMonth: number,
    targetYear: number,
  ): Promise<number> {
    const [result] = await this.db
      .select({
        total: sql<number>`COALESCE(SUM(${installments.amount}), 0)`.mapWith(Number),
      })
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

  findPaymentsTotalFromPeriod(cardId: string, month: number, year: number): Promise<number> {
    return findPaymentsTotalFromPeriod(this.db, cardId, month, year)
  }

  async findInvoiceSnapshot(cardId: string, month: number, year: number): Promise<InvoiceSnapshot> {
    const [[invoice], balance] = await Promise.all([
      this.db
        .select({ closedAt: invoices.closedAt })
        .from(invoices)
        .where(
          and(eq(invoices.cardId, cardId), eq(invoices.month, month), eq(invoices.year, year)),
        ),
      findInvoiceBalance(this.db, cardId, { month, year }),
    ])
    return {
      closedAt: invoice?.closedAt ?? null,
      grossTotal: balance.grossTotal,
      // own payments + credit rolled over from earlier invoices
      paymentsTotal: balance.paymentsTotal + balance.creditIn,
    }
  }

  async findMonthTotalAmount(
    cardId: string,
    targetMonth: number,
    targetYear: number,
  ): Promise<number> {
    return findInvoiceGrossTotal(this.db, cardId, targetMonth, targetYear)
  }

  // ─── Private helpers ──────────────────────────────────────────────────────────

  private countAnticipatableInstallments(
    currentInstallment: number,
    installmentsCount: number,
    targetMonth: number,
    targetYear: number,
    targetBill: { invoiceMonth: number; invoiceYear: number },
  ): number {
    for (let k = currentInstallment + 1; k <= installmentsCount; k++) {
      let m = targetMonth + (k - 1)
      let y = targetYear
      while (m > 11) {
        m -= 12
        y++
      }
      if (
        y > targetBill.invoiceYear ||
        (y === targetBill.invoiceYear && m > targetBill.invoiceMonth)
      ) {
        return installmentsCount - k + 1
      }
    }
    return 0
  }

  private mapPurchaseRows(
    rows: PurchaseRow[],
    targetMonth: number,
    targetYear: number,
    card: Pick<Card, 'dueDay' | 'closingOffsetDays' | 'anticipationMode'>,
    manualClosings: ManualClosing[],
  ): CardPurchase[] {
    const grouped = new Map<string, CardPurchase>()
    const memberMaps = new Map<string, Map<string, CardPurchaseMember>>()
    const groupNumbers = new Map<string, { minAll: number; minNonAnticipated: number | null }>()
    // purchaseId -> (purchaseMemberId -> installments anticipated into an earlier
    // competence). Keyed per pm so multiple rows of the same pm don't double count.
    const groupEarlier = new Map<string, Map<string, number>>()
    // Current open invoice: installments after it can still be anticipated.
    const targetBill = resolveInvoiceCompetence(new Date(), card, manualClosings)

    for (const { installment, pm, purchase, member, anticipatedEarlierCount } of rows) {
      const currentInstallment = installment.number
      const amount = Number(installment.amount)
      const isAnticipatedRow = installment.anticipatedAt != null

      let group = grouped.get(purchase.id)

      if (!group) {
        const anticipatableInstallments =
          card.anticipationMode === 'none' || pm.anticipatedAt
            ? 0
            : this.countAnticipatableInstallments(
                currentInstallment,
                purchase.installmentsCount,
                targetMonth,
                targetYear,
                targetBill,
              )

        group = {
          purchaseMemberId: pm.id,
          groupId: purchase.id,
          description: purchase.description,
          purchaseDate: purchase.purchaseDate,
          category: purchase.category,
          totalAmount: 0,
          installmentsCount: purchase.installmentsCount,
          kind: purchase.kind,
          elapsedInstallments: currentInstallment,
          remainingInstallments: 0,
          anticipatedAt: null,
          anticipatedInstallmentsCount: 0,
          anticipateFromInstallment: null,
          anticipatableInstallments,
          anticipationDiscount: 0,
          subscriptionId: purchase.subscriptionId ?? null,
          members: [],
        }
        grouped.set(purchase.id, group)
        memberMaps.set(purchase.id, new Map())
        groupNumbers.set(purchase.id, { minAll: currentInstallment, minNonAnticipated: null })
        groupEarlier.set(purchase.id, new Map())
      }

      // biome-ignore lint/style/noNonNullAssertion: set alongside group above
      groupEarlier.get(purchase.id)!.set(pm.id, anticipatedEarlierCount)

      // biome-ignore lint/style/noNonNullAssertion: set alongside group above
      const numbers = groupNumbers.get(purchase.id)!
      if (currentInstallment < numbers.minAll) numbers.minAll = currentInstallment
      if (!isAnticipatedRow) {
        if (numbers.minNonAnticipated === null || currentInstallment < numbers.minNonAnticipated) {
          numbers.minNonAnticipated = currentInstallment
        }
      }

      if (isAnticipatedRow) {
        group.anticipatedInstallmentsCount = (group.anticipatedInstallmentsCount ?? 0) + 1
        // biome-ignore lint/style/noNonNullAssertion: guarded by isAnticipatedRow
        const iso = installment.anticipatedAt!.toISOString()
        if (!group.anticipatedAt || iso > group.anticipatedAt) group.anticipatedAt = iso
        if (
          group.anticipateFromInstallment === null ||
          currentInstallment < group.anticipateFromInstallment
        ) {
          group.anticipateFromInstallment = currentInstallment
        }
      }

      group.totalAmount += amount
      group.anticipationDiscount += installmentDiscount(amount, installment.originalAmount)

      // biome-ignore lint/style/noNonNullAssertion: set alongside group above
      const memberMap = memberMaps.get(purchase.id)!
      const existingMember = memberMap.get(member.id)
      if (existingMember) {
        existingMember.installmentAmount += amount
      } else {
        const newMember: CardPurchaseMember = {
          id: member.id,
          name: member.name,
          relationship: member.relationship,
          installmentAmount: amount,
          perInstallmentAmount:
            Number(pm.installmentAmount) ||
            Math.round(Number(pm.amount) / purchase.installmentsCount),
          totalOwed: Number(pm.amount),
        }
        memberMap.set(member.id, newMember)
        group.members.push(newMember)
      }
    }

    for (const [purchaseId, group] of grouped) {
      // biome-ignore lint/style/noNonNullAssertion: set alongside group above
      const numbers = groupNumbers.get(purchaseId)!
      // biome-ignore lint/style/noNonNullAssertion: set alongside group above
      const earlierByPm = groupEarlier.get(purchaseId)!
      let anticipatedEarlierCount = 0
      for (const count of earlierByPm.values()) anticipatedEarlierCount += count
      const progress = {
        minNonAnticipated: numbers.minNonAnticipated,
        minAll: numbers.minAll,
        anticipatedEarlierCount,
      }
      group.elapsedInstallments = computeElapsedInstallments(progress)
      group.remainingInstallments = computeRemainingInstallments({
        ...progress,
        installmentsCount: group.installmentsCount,
        anticipatedInViewedCount: group.anticipatedInstallmentsCount ?? 0,
      })
    }

    return Array.from(grouped.values()).filter(g => g.members.length > 0)
  }

  async findAnticipatedPurchaseMembers(
    cardId: string,
  ): Promise<{ id: string; hasDiscount: boolean }[]> {
    return this.db
      .select({
        id: purchaseMembers.id,
        hasDiscount: sql<boolean>`bool_or(${installments.originalAmount} IS NOT NULL)`,
      })
      .from(purchaseMembers)
      .innerJoin(purchases, eq(purchaseMembers.purchaseId, purchases.id))
      .innerJoin(installments, eq(installments.purchaseMemberId, purchaseMembers.id))
      .where(and(eq(purchases.cardId, cardId), isNotNull(installments.anticipatedAt)))
      .groupBy(purchaseMembers.id)
  }

  async getAnticipationAnchors(
    pmId: string,
  ): Promise<{ month: number; year: number; count: number }[]> {
    return this.db
      .select({
        month: invoices.month,
        year: invoices.year,
        count: sql<number>`count(*)`.mapWith(Number),
      })
      .from(installments)
      .innerJoin(invoices, eq(installments.invoiceId, invoices.id))
      .where(and(eq(installments.purchaseMemberId, pmId), isNotNull(installments.anticipatedAt)))
      .groupBy(invoices.month, invoices.year)
      .orderBy(sql`count(*) desc`)
  }

  async revertAnticipationInInvoice(pmId: string, month: number, year: number): Promise<number> {
    const currentInvoiceIds = this.db
      .select({ id: invoices.id })
      .from(invoices)
      .where(and(eq(invoices.month, month), eq(invoices.year, year)))

    const reverted = await this.db
      .update(installments)
      .set({
        invoiceId: sql`${installments.originalInvoiceId}`,
        anticipatedAt: null,
        originalInvoiceId: null,
      })
      .where(
        and(
          eq(installments.purchaseMemberId, pmId),
          isNotNull(installments.anticipatedAt),
          isNotNull(installments.originalInvoiceId),
          // Discounted rows are owned by the purchase revert flow (which also restores the
          // member's total); reconcile never moves them.
          isNull(installments.originalAmount),
          inArray(installments.invoiceId, currentInvoiceIds),
        ),
      )
      .returning({ id: installments.id })
    return reverted.length
  }

  async countAnticipatedInstallments(pmId: string): Promise<number> {
    const [result] = await this.db
      .select({ count: sql<number>`count(*)`.mapWith(Number) })
      .from(installments)
      .where(and(eq(installments.purchaseMemberId, pmId), isNotNull(installments.anticipatedAt)))
    return result?.count ?? 0
  }

  async setPurchaseMemberAnticipation(pmId: string, anticipatedAt: Date | null): Promise<void> {
    await this.db
      .update(purchaseMembers)
      .set(
        anticipatedAt
          ? { anticipatedAt }
          : { anticipatedAt: null, anticipateFromInstallment: null },
      )
      .where(eq(purchaseMembers.id, pmId))
  }

  async reapplyAnticipation(params: {
    pmId: string
    mode: 'gap' | 'tail'
    count: number
    anchorMonth: number
    anchorYear: number
    cardId: string
  }): Promise<number> {
    const { pmId, mode, count, anchorMonth, anchorYear, cardId } = params

    const candidates = await this.db
      .select({ id: installments.id, number: installments.number })
      .from(installments)
      .innerJoin(invoices, eq(installments.invoiceId, invoices.id))
      .where(
        and(
          eq(installments.purchaseMemberId, pmId),
          isNull(installments.paidAt),
          isNull(installments.anticipatedAt),
          sql`(${invoices.year} > ${anchorYear} OR (${invoices.year} = ${anchorYear} AND ${invoices.month} > ${anchorMonth}))`,
        ),
      )
      .orderBy(installments.number)

    const selected =
      mode === 'tail' ? [...candidates].reverse().slice(0, count) : candidates.slice(0, count)
    if (selected.length === 0) return 0

    return this.db.transaction(async tx => {
      let [inv] = await tx
        .select({ id: invoices.id })
        .from(invoices)
        .where(
          and(
            eq(invoices.cardId, cardId),
            eq(invoices.month, anchorMonth),
            eq(invoices.year, anchorYear),
          ),
        )
      if (!inv) {
        const [created] = await tx
          .insert(invoices)
          .values({
            cardId,
            month: anchorMonth,
            year: anchorYear,
            dueDate: new Date(anchorYear, anchorMonth, 1),
          })
          .returning({ id: invoices.id })
        inv = created
      }
      await tx
        .update(installments)
        .set({
          invoiceId: inv.id,
          originalInvoiceId: sql`COALESCE(${installments.originalInvoiceId}, ${installments.invoiceId})`,
          anticipatedAt: new Date(),
        })
        .where(
          inArray(
            installments.id,
            selected.map(s => s.id),
          ),
        )
      return selected.length
    })
  }

  async findInvoicePaymentSummary(
    cardId: string,
    targetMonth: number,
    targetYear: number,
  ): Promise<MemberPaymentSummary[]> {
    const ps = this.db
      .select({
        memberId: memberPayments.memberId,
        totalPaid: sql<number>`coalesce(sum(${memberPayments.amount}), 0)`.as('total_paid'),
      })
      .from(memberPayments)
      .where(
        and(
          eq(memberPayments.cardId, cardId),
          eq(memberPayments.targetMonth, targetMonth),
          eq(memberPayments.targetYear, targetYear),
        ),
      )
      .groupBy(memberPayments.memberId)
      .as('ps')

    const cs = this.db
      .select({
        memberId: memberCoverages.memberId,
        totalCovered: sql<number>`coalesce(sum(${memberCoverages.amount}), 0)`.as('total_covered'),
        coverageRepaid: sql<number>`coalesce(sum(${memberCoverages.amountRepaid}), 0)`.as(
          'coverage_repaid',
        ),
      })
      .from(memberCoverages)
      .where(
        and(
          eq(memberCoverages.cardId, cardId),
          eq(memberCoverages.targetMonth, targetMonth),
          eq(memberCoverages.targetYear, targetYear),
        ),
      )
      .groupBy(memberCoverages.memberId)
      .as('cs')

    const rows = await this.db
      .select({
        id: members.id,
        name: members.name,
        relationship: members.relationship,
        totalOwed: sql<number>`
          COALESCE(
            SUM(
              CASE
                WHEN ${installments.number} >= ${purchaseMembers.startInstallment}
                  AND ${installments.number} <= COALESCE(${purchaseMembers.endInstallment}, ${purchases.installmentsCount})
                THEN ${installments.amount}
                ELSE 0
              END
            ),
            0
          )
        `.mapWith(Number),
        totalPaid: sql<number>`coalesce(max(${ps.totalPaid}), 0)`.mapWith(Number),
        totalCovered: sql<number>`coalesce(max(${cs.totalCovered}), 0)`.mapWith(Number),
        coverageRepaid: sql<number>`coalesce(max(${cs.coverageRepaid}), 0)`.mapWith(Number),
      })
      .from(installments)
      .innerJoin(invoices, eq(installments.invoiceId, invoices.id))
      .innerJoin(purchaseMembers, eq(installments.purchaseMemberId, purchaseMembers.id))
      .innerJoin(purchases, eq(purchaseMembers.purchaseId, purchases.id))
      .innerJoin(members, eq(purchaseMembers.memberId, members.id))
      .leftJoin(ps, eq(ps.memberId, members.id))
      .leftJoin(cs, eq(cs.memberId, members.id))
      .where(
        and(
          eq(purchases.cardId, cardId),
          eq(invoices.month, targetMonth),
          eq(invoices.year, targetYear),
        ),
      )
      .groupBy(members.id, members.name, members.relationship)

    return rows.map(row => {
      const hasAnyRecord = row.totalPaid > 0 || row.totalCovered > 0
      const effectivePaid = row.totalPaid + row.coverageRepaid
      return {
        id: row.id,
        name: row.name,
        relationship: row.relationship,
        totalOwed: row.totalOwed,
        totalPaid: row.totalPaid,
        remaining: hasAnyRecord ? Math.max(row.totalOwed - row.totalPaid, 0) : 0,
        isLate: hasAnyRecord ? row.totalOwed > effectivePaid : null,
      }
    })
  }
}
