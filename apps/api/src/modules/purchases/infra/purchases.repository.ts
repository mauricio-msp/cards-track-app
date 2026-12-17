import { and, eq, inArray, isNotNull, isNull, sql } from 'drizzle-orm'
import { uuidv7 } from 'uuidv7'

import type { db as Db } from '@/db'
import {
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
import type {
  AnticipatedInstallment,
  FutureInstallment,
  IPurchasesRepository,
  PaidInstallmentAmount,
  PurchaseCard,
  PurchaseCreateResult,
  PurchaseMemberWithCard,
  RevertAnticipationsResult,
} from '@/modules/purchases/domain/repositories/purchases.repository.interface'
import type { CreatePurchaseInput } from '@/modules/purchases/http/dto/purchases.dto'
import { installmentDiscount } from '@/utils/installment-discount'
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
    const {
      cardId,
      members: membersInput,
      description,
      category,
      installmentsCount,
      isRecurring,
      billingDay,
      kind,
    } = data

    return this.db.transaction(async tx => {
      let [firstInvoice] = await tx
        .select()
        .from(invoices)
        .where(
          and(
            eq(invoices.cardId, cardId),
            eq(invoices.month, invoiceMonth),
            eq(invoices.year, invoiceYear),
          ),
        )

      if (!firstInvoice) {
        const [newInv] = await tx
          .insert(invoices)
          .values({
            cardId,
            month: invoiceMonth,
            year: invoiceYear,
            dueDate: new Date(invoiceYear, invoiceMonth, card.dueDay),
          })
          .returning()
        firstInvoice = newInv
      }

      const memberSubscriptionMap: Record<string, string> = {}
      if (isRecurring && billingDay) {
        for (const member of membersInput) {
          const [sub] = await tx
            .insert(subscriptions)
            .values({
              userId,
              cardId,
              memberId: member.id,
              name: description,
              amount: Math.round(member.amount / installmentsCount),
              billingDay,
            })
            .returning({ id: subscriptions.id })
          memberSubscriptionMap[member.id] = sub.id
        }
      }

      const purchaseId = uuidv7()
      const [purchase] = await tx
        .insert(purchases)
        .values({
          id: purchaseId,
          cardId,
          invoiceId: firstInvoice.id,
          subscriptionId:
            isRecurring && billingDay ? (memberSubscriptionMap[membersInput[0].id] ?? null) : null,
          description,
          category: category ?? null,
          purchaseDate: purchaseDateResetHours.toISOString().split('T')[0],
          installmentsCount,
          kind,
        })
        .returning()

      const createdMembers: PurchaseCreateResult['members'] = []

      for (const member of membersInput) {
        const start = member.startInstallment ?? 1
        const end = member.endInstallment ?? installmentsCount
        const activeCount = end - start + 1

        if (activeCount <= 0 || end > installmentsCount) {
          throw new Error(`Intervalo de parcelas inválido para o membro ${member.name}`)
        }

        const singleValue = Math.round(member.amount / installmentsCount)
        const totalAmount = singleValue * activeCount

        const [pm] = await tx
          .insert(purchaseMembers)
          .values({
            purchaseId,
            memberId: member.id,
            amount: totalAmount,
            installmentAmount: singleValue,
            startInstallment: start,
            endInstallment: end,
          })
          .returning()

        const installmentRows: Array<typeof installments.$inferInsert> = []

        for (let i = 0; i < installmentsCount; i++) {
          const num = i + 1
          if (num < start || num > end) continue

          let m = invoiceMonth + i
          let y = invoiceYear
          while (m > 11) {
            m -= 12
            y++
          }

          let [inv] = await tx
            .select()
            .from(invoices)
            .where(and(eq(invoices.cardId, cardId), eq(invoices.month, m), eq(invoices.year, y)))

          if (!inv) {
            const [newInv] = await tx
              .insert(invoices)
              .values({
                id: uuidv7(),
                cardId,
                month: m,
                year: y,
                dueDate: new Date(y, m, card.dueDay),
              })
              .returning()
            inv = newInv
          }

          installmentRows.push({
            purchaseMemberId: pm.id,
            invoiceId: inv.id,
            memberId: member.id,
            number: num,
            amount: singleValue,
          })
        }

        if (installmentRows.length > 0) {
          await tx.insert(installments).values(installmentRows)
        }

        createdMembers.push({
          purchaseMemberId: pm.id,
          memberId: pm.memberId,
          amount: pm.amount,
          installmentAmount: pm.installmentAmount,
          startInstallment: pm.startInstallment,
          endInstallment: pm.endInstallment ?? null,
        })
      }

      return {
        purchaseId: purchase.id,
        cardId: purchase.cardId,
        description: purchase.description,
        category: purchase.category,
        purchaseDate: purchase.purchaseDate,
        installmentsCount: purchase.installmentsCount,
        kind: purchase.kind,
        members: createdMembers,
      }
    })
  }

  async findPurchaseMemberByIdAndOwner(
    pmId: string,
    userId: string,
  ): Promise<{ purchaseId: string } | null> {
    const [row] = await this.db
      .select({ purchaseId: purchaseMembers.purchaseId })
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
  ): Promise<{ id: string } | null> {
    const [row] = await this.db
      .select({ id: purchaseMembers.id })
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
