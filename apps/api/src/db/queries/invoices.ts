import { and, between, eq, inArray, isNotNull, lte, sql } from 'drizzle-orm'

import type { db as Db } from '@/db'
import { installments, invoicePayments, invoices, purchaseMembers, purchases } from '@/db/schema'
import { type InvoiceBalance, invoiceBalanceFor } from '@/utils/invoice-credit'
import type { InvoicePeriod } from '@/utils/invoice-dates'
import type { ManualClosing } from '@/utils/resolve-invoice-competence'

type Tx = Parameters<Parameters<typeof Db.transaction>[0]>[0]
/** Accepts the root db or a transaction, so helpers compose inside callers' transactions. */
export type DbOrTx = typeof Db | Tx

/** Invoices of the card that were closed manually (input for `resolveInvoiceCompetence`). */
export async function findManualClosings(db: DbOrTx, cardId: string): Promise<ManualClosing[]> {
  const rows = await db
    .select({ month: invoices.month, year: invoices.year, closedAt: invoices.closedAt })
    .from(invoices)
    .where(and(eq(invoices.cardId, cardId), isNotNull(invoices.closedAt)))

  return rows.flatMap(r =>
    r.closedAt ? [{ month: r.month, year: r.year, closedAt: r.closedAt }] : [],
  )
}

/** Manual closings of several cards in one query, keyed by card id. */
export async function findManualClosingsByCards(
  db: DbOrTx,
  cardIds: string[],
): Promise<Map<string, ManualClosing[]>> {
  const byCard = new Map<string, ManualClosing[]>()
  if (cardIds.length === 0) return byCard

  const rows = await db
    .select({
      cardId: invoices.cardId,
      month: invoices.month,
      year: invoices.year,
      closedAt: invoices.closedAt,
    })
    .from(invoices)
    .where(and(inArray(invoices.cardId, cardIds), isNotNull(invoices.closedAt)))

  for (const r of rows) {
    if (!r.closedAt) continue
    const list = byCard.get(r.cardId) ?? []
    list.push({ month: r.month, year: r.year, closedAt: r.closedAt })
    byCard.set(r.cardId, list)
  }
  return byCard
}

export type InvoiceRow = typeof invoices.$inferSelect

/** Returns the card invoice for the period, creating it when missing. */
export async function getOrCreateInvoice(
  db: DbOrTx,
  params: { cardId: string; month: number; year: number; dueDay: number },
): Promise<InvoiceRow> {
  const { cardId, month, year, dueDay } = params

  const [existing] = await db
    .select()
    .from(invoices)
    .where(and(eq(invoices.cardId, cardId), eq(invoices.month, month), eq(invoices.year, year)))

  if (existing) return existing

  const [created] = await db
    .insert(invoices)
    .values({ cardId, month, year, dueDate: new Date(year, month, dueDay) })
    .onConflictDoNothing({ target: [invoices.cardId, invoices.month, invoices.year] })
    .returning()

  if (created) return created

  // Lost a concurrent insert race: the row exists now.
  const [raced] = await db
    .select()
    .from(invoices)
    .where(and(eq(invoices.cardId, cardId), eq(invoices.month, month), eq(invoices.year, year)))
  if (!raced) throw new Error(`Invoice ${month}/${year} of card ${cardId} could not be created`)
  return raced
}

/** Sum of partial payments (cents) on the card invoices from the given period onward. */
export async function findPaymentsTotalFromPeriod(
  db: DbOrTx,
  cardId: string,
  month: number,
  year: number,
): Promise<number> {
  const [result] = await db
    .select({ total: sql<number>`COALESCE(SUM(${invoicePayments.amount}), 0)`.mapWith(Number) })
    .from(invoicePayments)
    .innerJoin(invoices, eq(invoicePayments.invoiceId, invoices.id))
    .where(
      and(
        eq(invoices.cardId, cardId),
        sql`(${invoices.year} > ${year} OR (${invoices.year} = ${year} AND ${invoices.month} >= ${month}))`,
      ),
    )

  return result?.total ?? 0
}

/** Installments billed in the period, limited to each member's active installment range. */
const grossAmount = sql<number>`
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
`.mapWith(Number)

const periodIndex = sql<number>`(${invoices.year} * 12 + ${invoices.month})`
const indexOf = ({ month, year }: InvoicePeriod) => year * 12 + month

/**
 * Gross invoice total (cents): installments billed in the period. Loans included — they
 * are billed on the card.
 */
export async function findInvoiceGrossTotal(
  db: DbOrTx,
  cardId: string,
  month: number,
  year: number,
): Promise<number> {
  const [result] = await db
    .select({ total: grossAmount })
    .from(installments)
    .innerJoin(invoices, eq(installments.invoiceId, invoices.id))
    .innerJoin(purchaseMembers, eq(installments.purchaseMemberId, purchaseMembers.id))
    .innerJoin(purchases, eq(purchaseMembers.purchaseId, purchases.id))
    .where(and(eq(purchases.cardId, cardId), eq(invoices.month, month), eq(invoices.year, year)))

  return result?.total ?? 0
}

/** Gross totals of every card invoice between `from` and `to` (inclusive), one query. */
async function findInvoiceGrossTotalsBetween(
  db: DbOrTx,
  cardId: string,
  from: InvoicePeriod,
  to: InvoicePeriod,
): Promise<(InvoicePeriod & { grossTotal: number })[]> {
  return db
    .select({ month: invoices.month, year: invoices.year, grossTotal: grossAmount })
    .from(installments)
    .innerJoin(invoices, eq(installments.invoiceId, invoices.id))
    .innerJoin(purchaseMembers, eq(installments.purchaseMemberId, purchaseMembers.id))
    .innerJoin(purchases, eq(purchaseMembers.purchaseId, purchases.id))
    .where(and(eq(purchases.cardId, cardId), between(periodIndex, indexOf(from), indexOf(to))))
    .groupBy(invoices.month, invoices.year)
}

/** Partial payments of the card summed per invoice, up to `upTo` (inclusive). */
async function findPaymentsTotalsUpTo(
  db: DbOrTx,
  cardId: string,
  upTo: InvoicePeriod,
): Promise<(InvoicePeriod & { paymentsTotal: number })[]> {
  return db
    .select({
      month: invoices.month,
      year: invoices.year,
      paymentsTotal: sql<number>`COALESCE(SUM(${invoicePayments.amount}), 0)`.mapWith(Number),
    })
    .from(invoicePayments)
    .innerJoin(invoices, eq(invoicePayments.invoiceId, invoices.id))
    .where(and(eq(invoices.cardId, cardId), lte(periodIndex, indexOf(upTo))))
    .groupBy(invoices.month, invoices.year)
}

/**
 * Invoice balance with bank-like credit roll-over: what was paid beyond earlier invoices
 * (their gross dropped after the payment) settles this one. See `rollInvoiceCredits`.
 */
export async function findInvoiceBalance(
  db: DbOrTx,
  cardId: string,
  period: InvoicePeriod,
): Promise<InvoiceBalance> {
  const payments = await findPaymentsTotalsUpTo(db, cardId, period)
  const first = payments.reduce(
    (min, p) => (indexOf(p) < indexOf(min) ? { month: p.month, year: p.year } : min),
    period,
  )
  const grossTotals = await findInvoiceGrossTotalsBetween(db, cardId, first, period)
  return invoiceBalanceFor(period, payments, grossTotals)
}
