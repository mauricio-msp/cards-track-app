import { and, asc, eq, inArray, isNull } from 'drizzle-orm'

import type { db as Db } from '@/db'
import {
  type DbOrTx,
  findInvoiceBalance,
  findManualClosings,
  getOrCreateInvoice,
} from '@/db/queries/invoices'
import {
  cards,
  installments,
  invoicePayments,
  invoices,
  purchaseMembers,
  purchases,
} from '@/db/schema'
import {
  type DateWindow,
  planInstallmentShifts,
  selectPurchasesToMove,
} from '@/modules/invoices/domain/reallocation'
import type {
  IInvoicesRepository,
  InvoiceCard,
  InvoicePayment,
  InvoicePaymentWithPeriod,
  InvoiceRecord,
  ReallocationParams,
} from '@/modules/invoices/domain/repositories/invoices.repository.interface'
import { addMonths, type InvoicePeriod } from '@/utils/invoice-dates'
import type { ManualClosing } from '@/utils/resolve-invoice-competence'

export class InvoicesRepository implements IInvoicesRepository {
  constructor(private readonly db: typeof Db) {}

  async findCard(cardId: string, userId: string): Promise<InvoiceCard | null> {
    const [card] = await this.db
      .select({ id: cards.id, dueDay: cards.dueDay, closingOffsetDays: cards.closingOffsetDays })
      .from(cards)
      .where(and(eq(cards.id, cardId), eq(cards.ownerUserId, userId), isNull(cards.deletedAt)))
    return card ?? null
  }

  findManualClosings(cardId: string): Promise<ManualClosing[]> {
    return findManualClosings(this.db, cardId)
  }

  findInvoice(cardId: string, period: InvoicePeriod): Promise<InvoiceRecord | null> {
    return this.findInvoiceIn(this.db, cardId, period)
  }

  async findGrossAndCredit(
    cardId: string,
    period: InvoicePeriod,
  ): Promise<{ grossTotal: number; creditIn: number }> {
    const { grossTotal, creditIn } = await findInvoiceBalance(this.db, cardId, period)
    return { grossTotal, creditIn }
  }

  async countPurchasesToMove(
    cardId: string,
    period: InvoicePeriod,
    window: DateWindow,
  ): Promise<number> {
    const invoice = await this.findInvoiceIn(this.db, cardId, period)
    if (!invoice) return 0
    const candidates = await this.findInvoicePurchases(this.db, invoice.id)
    return selectPurchasesToMove(candidates, window).length
  }

  closeInvoice({ cardId, dueDay, period, window }: ReallocationParams): Promise<number> {
    return this.db.transaction(async tx => {
      const invoice = await getOrCreateInvoice(tx, { cardId, dueDay, ...period })

      await tx.update(invoices).set({ closedAt: window.from }).where(eq(invoices.id, invoice.id))

      return this.movePurchases(tx, {
        cardId,
        dueDay,
        sourceInvoiceId: invoice.id,
        firstInvoice: addMonths(period, 1),
        window,
        delta: 1,
      })
    })
  }

  reopenInvoice({ cardId, dueDay, period, window }: ReallocationParams): Promise<number> {
    return this.db.transaction(async tx => {
      const next = await this.findInvoiceIn(tx, cardId, addMonths(period, 1))

      const moved = next
        ? await this.movePurchases(tx, {
            cardId,
            dueDay,
            sourceInvoiceId: next.id,
            firstInvoice: period,
            window,
            delta: -1,
          })
        : 0

      await tx
        .update(invoices)
        .set({ closedAt: null })
        .where(
          and(
            eq(invoices.cardId, cardId),
            eq(invoices.month, period.month),
            eq(invoices.year, period.year),
          ),
        )

      return moved
    })
  }

  // ─── Partial payments ─────────────────────────────────────────────────────────

  findPayments(cardId: string, period: InvoicePeriod): Promise<InvoicePayment[]> {
    return this.db
      .select({
        id: invoicePayments.id,
        amount: invoicePayments.amount,
        paidAt: invoicePayments.paidAt,
      })
      .from(invoicePayments)
      .innerJoin(invoices, eq(invoicePayments.invoiceId, invoices.id))
      .where(
        and(
          eq(invoices.cardId, cardId),
          eq(invoices.month, period.month),
          eq(invoices.year, period.year),
        ),
      )
      .orderBy(asc(invoicePayments.paidAt), asc(invoicePayments.createdAt))
  }

  async findPayment(cardId: string, paymentId: string): Promise<InvoicePaymentWithPeriod | null> {
    const [payment] = await this.db
      .select({
        id: invoicePayments.id,
        amount: invoicePayments.amount,
        paidAt: invoicePayments.paidAt,
        month: invoices.month,
        year: invoices.year,
      })
      .from(invoicePayments)
      .innerJoin(invoices, eq(invoicePayments.invoiceId, invoices.id))
      .where(and(eq(invoicePayments.id, paymentId), eq(invoices.cardId, cardId)))
    return payment ?? null
  }

  createPayment(params: {
    cardId: string
    dueDay: number
    period: InvoicePeriod
    amount: number
    paidAt: string
  }): Promise<InvoicePayment> {
    const { cardId, dueDay, period, amount, paidAt } = params
    return this.db.transaction(async tx => {
      const invoice = await getOrCreateInvoice(tx, { cardId, dueDay, ...period })
      const [payment] = await tx
        .insert(invoicePayments)
        .values({ invoiceId: invoice.id, amount, paidAt })
        .returning({
          id: invoicePayments.id,
          amount: invoicePayments.amount,
          paidAt: invoicePayments.paidAt,
        })
      return payment
    })
  }

  async updatePayment(
    paymentId: string,
    data: { amount: number; paidAt: string },
  ): Promise<InvoicePayment> {
    const [payment] = await this.db
      .update(invoicePayments)
      .set(data)
      .where(eq(invoicePayments.id, paymentId))
      .returning({
        id: invoicePayments.id,
        amount: invoicePayments.amount,
        paidAt: invoicePayments.paidAt,
      })
    return payment
  }

  async deletePayment(paymentId: string): Promise<void> {
    await this.db.delete(invoicePayments).where(eq(invoicePayments.id, paymentId))
  }

  // ─── Private helpers ──────────────────────────────────────────────────────────

  private async findInvoiceIn(
    db: DbOrTx,
    cardId: string,
    period: InvoicePeriod,
  ): Promise<InvoiceRecord | null> {
    const [invoice] = await db
      .select({ id: invoices.id, closedAt: invoices.closedAt })
      .from(invoices)
      .where(
        and(
          eq(invoices.cardId, cardId),
          eq(invoices.month, period.month),
          eq(invoices.year, period.year),
        ),
      )
    return invoice ?? null
  }

  private findInvoicePurchases(db: DbOrTx, invoiceId: string) {
    return db
      .select({ id: purchases.id, purchaseDate: purchases.purchaseDate, kind: purchases.kind })
      .from(purchases)
      .where(eq(purchases.invoiceId, invoiceId))
  }

  /**
   * Moves the purchases of `sourceInvoiceId` dated in `window` by `delta` invoices:
   * each non-anticipated installment shifts `delta` months and the purchase's first
   * invoice becomes `firstInvoice`. Returns how many purchases moved.
   */
  private async movePurchases(
    tx: DbOrTx,
    params: {
      cardId: string
      dueDay: number
      sourceInvoiceId: string
      firstInvoice: InvoicePeriod
      window: DateWindow
      delta: 1 | -1
    },
  ): Promise<number> {
    const { cardId, dueDay, sourceInvoiceId, firstInvoice, window, delta } = params

    const candidates = await this.findInvoicePurchases(tx, sourceInvoiceId)
    const purchaseIds = selectPurchasesToMove(candidates, window).map(p => p.id)
    if (purchaseIds.length === 0) return 0

    const rows = await tx
      .select({
        id: installments.id,
        month: invoices.month,
        year: invoices.year,
        anticipatedAt: installments.anticipatedAt,
      })
      .from(installments)
      .innerJoin(purchaseMembers, eq(installments.purchaseMemberId, purchaseMembers.id))
      .innerJoin(invoices, eq(installments.invoiceId, invoices.id))
      .where(inArray(purchaseMembers.purchaseId, purchaseIds))

    for (const shift of planInstallmentShifts(rows, delta)) {
      const target = await getOrCreateInvoice(tx, { cardId, dueDay, ...shift })
      await tx
        .update(installments)
        .set({ invoiceId: target.id })
        .where(inArray(installments.id, shift.installmentIds))
    }

    const first = await getOrCreateInvoice(tx, { cardId, dueDay, ...firstInvoice })
    await tx
      .update(purchases)
      .set({ invoiceId: first.id })
      .where(inArray(purchases.id, purchaseIds))

    return purchaseIds.length
  }
}
