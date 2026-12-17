import { and, asc, between, eq, ilike, isNull, lte, sql } from 'drizzle-orm'

import type { db as Db } from '@/db'
import {
  cards,
  extraIncomes,
  fixedExpenseInstallments,
  fixedExpenses,
  incomeDeductions,
  incomeSettings,
  installments,
  invoicePayments,
  invoices,
  members,
  purchaseMembers,
  purchases,
  salaries,
} from '@/db/schema'
import type {
  CardBill,
  FixedBill,
  InvoiceGrossTotal,
  InvoicePayment,
} from '@/modules/income/domain/cashflow'
import type { ExtraIncomeEntry, MonthRef } from '@/modules/income/domain/projection'
import type {
  DeductionRecord,
  IIncomeRepository,
  IncomeSettingsRecord,
  MemberRef,
  NewExtraIncomes,
  SalaryRecord,
} from '@/modules/income/domain/repositories/income.repository.interface'
import type {
  CreateDeductionInput,
  UpdateDeductionInput,
  UpdateExtraIncomeInput,
  UpsertSalaryInput,
} from '@/modules/income/http/dto/income.dto'

const activeMemberOf = (userId: string) =>
  and(eq(members.userId, userId), isNull(members.deletedAt))

export class IncomeRepository implements IIncomeRepository {
  constructor(private readonly db: typeof Db) {}

  async findOwnedActiveMember(memberId: string, userId: string): Promise<MemberRef | null> {
    const [member] = await this.db
      .select({ id: members.id, name: members.name })
      .from(members)
      .where(and(eq(members.id, memberId), activeMemberOf(userId)))
      .limit(1)
    return member ?? null
  }

  async findTitularMember(userId: string): Promise<MemberRef | null> {
    const [member] = await this.db
      .select({ id: members.id, name: members.name })
      .from(members)
      .where(and(activeMemberOf(userId), ilike(members.relationship, 'titular')))
      .orderBy(asc(members.createdAt))
      .limit(1)
    return member ?? null
  }

  async findSettings(userId: string): Promise<IncomeSettingsRecord | null> {
    const [row] = await this.db
      .select({
        memberId: incomeSettings.memberId,
        calculateTaxes: incomeSettings.calculateTaxes,
        dependents: incomeSettings.dependents,
        salaryPayDay: incomeSettings.salaryPayDay,
        balanceDate: incomeSettings.balanceDate,
        emergencyReserve: incomeSettings.emergencyReserve,
        saveSurplus: incomeSettings.saveSurplus,
        cdiAnnualRate: incomeSettings.cdiAnnualRate,
        cdiPercentage: incomeSettings.cdiPercentage,
      })
      .from(incomeSettings)
      .where(eq(incomeSettings.userId, userId))
      .limit(1)
    return row ?? null
  }

  async upsertSettings(userId: string, patch: Partial<IncomeSettingsRecord>): Promise<void> {
    await this.db
      .insert(incomeSettings)
      .values({ userId, ...patch })
      .onConflictDoUpdate({
        target: incomeSettings.userId,
        set: { ...patch, updatedAt: new Date() },
      })
  }

  async listSalaries(userId: string): Promise<SalaryRecord[]> {
    return this.db
      .select({
        id: salaries.id,
        grossAmount: salaries.grossAmount,
        effectiveMonth: salaries.effectiveMonth,
        effectiveYear: salaries.effectiveYear,
      })
      .from(salaries)
      .where(eq(salaries.userId, userId))
      .orderBy(asc(salaries.effectiveYear), asc(salaries.effectiveMonth))
  }

  async upsertSalary(userId: string, data: UpsertSalaryInput): Promise<{ id: string }> {
    const [row] = await this.db
      .insert(salaries)
      .values({ userId, ...data })
      .onConflictDoUpdate({
        target: [salaries.userId, salaries.effectiveYear, salaries.effectiveMonth],
        set: { grossAmount: data.grossAmount },
      })
      .returning({ id: salaries.id })
    return row
  }

  async deleteSalary(id: string, userId: string): Promise<boolean> {
    const rows = await this.db
      .delete(salaries)
      .where(and(eq(salaries.id, id), eq(salaries.userId, userId)))
      .returning({ id: salaries.id })
    return rows.length > 0
  }

  async listDeductions(userId: string): Promise<DeductionRecord[]> {
    return this.db
      .select({
        id: incomeDeductions.id,
        name: incomeDeductions.name,
        amount: incomeDeductions.amount,
      })
      .from(incomeDeductions)
      .where(eq(incomeDeductions.userId, userId))
      .orderBy(asc(incomeDeductions.createdAt))
  }

  async createDeduction(userId: string, data: CreateDeductionInput): Promise<{ id: string }> {
    const [row] = await this.db
      .insert(incomeDeductions)
      .values({ userId, ...data })
      .returning({ id: incomeDeductions.id })
    return row
  }

  async updateDeduction(id: string, userId: string, data: UpdateDeductionInput): Promise<boolean> {
    const rows = await this.db
      .update(incomeDeductions)
      .set(data)
      .where(and(eq(incomeDeductions.id, id), eq(incomeDeductions.userId, userId)))
      .returning({ id: incomeDeductions.id })
    return rows.length > 0
  }

  async deleteDeduction(id: string, userId: string): Promise<boolean> {
    const rows = await this.db
      .delete(incomeDeductions)
      .where(and(eq(incomeDeductions.id, id), eq(incomeDeductions.userId, userId)))
      .returning({ id: incomeDeductions.id })
    return rows.length > 0
  }

  async listExtras(userId: string): Promise<ExtraIncomeEntry[]> {
    return this.db
      .select({
        id: extraIncomes.id,
        kind: extraIncomes.kind,
        description: extraIncomes.description,
        month: extraIncomes.month,
        year: extraIncomes.year,
        amount: extraIncomes.amount,
        startDate: extraIncomes.startDate,
        endDate: extraIncomes.endDate,
        receivedDay: extraIncomes.receivedDay,
      })
      .from(extraIncomes)
      .where(eq(extraIncomes.userId, userId))
      .orderBy(asc(extraIncomes.year), asc(extraIncomes.month), asc(extraIncomes.createdAt))
  }

  async createExtras(userId: string, data: NewExtraIncomes): Promise<{ ids: string[] }> {
    const rows = await this.db
      .insert(extraIncomes)
      .values(
        data.entries.map(entry => ({
          userId,
          kind: data.kind,
          description: data.description ?? null,
          ...entry,
        })),
      )
      .returning({ id: extraIncomes.id })
    return { ids: rows.map(row => row.id) }
  }

  async updateExtra(id: string, userId: string, data: UpdateExtraIncomeInput): Promise<boolean> {
    const rows = await this.db
      .update(extraIncomes)
      .set(data)
      .where(and(eq(extraIncomes.id, id), eq(extraIncomes.userId, userId)))
      .returning({ id: extraIncomes.id })
    return rows.length > 0
  }

  async deleteExtra(id: string, userId: string): Promise<boolean> {
    const rows = await this.db
      .delete(extraIncomes)
      .where(and(eq(extraIncomes.id, id), eq(extraIncomes.userId, userId)))
      .returning({ id: extraIncomes.id })
    return rows.length > 0
  }

  async sumCardInstallmentsByMonth(
    memberId: string,
    userId: string,
    from: MonthRef,
    to: MonthRef,
  ): Promise<CardBill[]> {
    const periodIndex = sql<number>`(${invoices.year} * 12 + ${invoices.month})`

    // Joins mirror members.repository.findPurchasesGroupedByCard so totals match the member tab
    const rows = await this.db
      .select({
        cardId: cards.id,
        name: cards.name,
        dueDay: cards.dueDay,
        month: invoices.month,
        year: invoices.year,
        amount: sql<number>`COALESCE(SUM(${installments.amount}), 0)`.mapWith(Number),
      })
      .from(cards)
      .innerJoin(invoices, eq(invoices.cardId, cards.id))
      .innerJoin(installments, eq(installments.invoiceId, invoices.id))
      .innerJoin(
        purchaseMembers,
        and(
          eq(installments.purchaseMemberId, purchaseMembers.id),
          eq(purchaseMembers.memberId, memberId),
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
      .where(
        and(
          eq(cards.ownerUserId, userId),
          between(periodIndex, from.year * 12 + from.month, to.year * 12 + to.month),
        ),
      )
      .groupBy(cards.id, cards.name, cards.dueDay, invoices.month, invoices.year)
      .orderBy(asc(invoices.year), asc(invoices.month), asc(cards.name))

    return rows
  }

  async listInvoicePayments(userId: string, to: MonthRef): Promise<InvoicePayment[]> {
    const periodIndex = sql<number>`(${invoices.year} * 12 + ${invoices.month})`

    return this.db
      .select({
        id: invoicePayments.id,
        cardId: invoices.cardId,
        month: invoices.month,
        year: invoices.year,
        amount: invoicePayments.amount,
        paidAt: invoicePayments.paidAt,
      })
      .from(invoicePayments)
      .innerJoin(invoices, eq(invoicePayments.invoiceId, invoices.id))
      .innerJoin(cards, eq(invoices.cardId, cards.id))
      .where(and(eq(cards.ownerUserId, userId), lte(periodIndex, to.year * 12 + to.month)))
  }

  async listInvoiceGrossTotals(
    userId: string,
    from: MonthRef,
    to: MonthRef,
  ): Promise<InvoiceGrossTotal[]> {
    const periodIndex = sql<number>`(${invoices.year} * 12 + ${invoices.month})`

    // Same rules as the invoice total (findInvoiceGrossTotal): each member's active range
    return this.db
      .select({
        cardId: invoices.cardId,
        month: invoices.month,
        year: invoices.year,
        grossTotal: sql<number>`COALESCE(SUM(${installments.amount}), 0)`.mapWith(Number),
      })
      .from(installments)
      .innerJoin(invoices, eq(installments.invoiceId, invoices.id))
      .innerJoin(cards, eq(invoices.cardId, cards.id))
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
      .where(
        and(
          eq(cards.ownerUserId, userId),
          between(periodIndex, from.year * 12 + from.month, to.year * 12 + to.month),
        ),
      )
      .groupBy(invoices.cardId, invoices.month, invoices.year)
  }

  async listFixedExpenseInstallments(
    memberId: string,
    userId: string,
    fromDate: string,
    toDate: string,
  ): Promise<FixedBill[]> {
    const rows = await this.db
      .select({
        fixedExpenseId: fixedExpenses.id,
        name: fixedExpenses.name,
        dueDate: fixedExpenseInstallments.dueDate,
        amount: fixedExpenseInstallments.amount,
        isEstimated: fixedExpenseInstallments.isEstimated,
      })
      .from(fixedExpenseInstallments)
      .innerJoin(fixedExpenses, eq(fixedExpenseInstallments.fixedExpenseId, fixedExpenses.id))
      .where(
        and(
          eq(fixedExpenses.memberId, memberId),
          eq(fixedExpenses.userId, userId),
          between(fixedExpenseInstallments.dueDate, fromDate, toDate),
        ),
      )
      .orderBy(asc(fixedExpenseInstallments.dueDate), asc(fixedExpenses.name))

    return rows
  }
}
