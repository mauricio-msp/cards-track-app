import { and, asc, between, eq, gt, inArray, isNull, lte } from 'drizzle-orm'

import type { db as Db } from '@/db'
import {
  type FixedExpenseKind,
  fixedExpenseInstallments,
  fixedExpenses,
  members,
} from '@/db/schema'
import type {
  FixedExpenseRecord,
  FixedExpenseWithInstallments,
  IFixedExpensesRepository,
  InstallmentPatch,
  MemberMonthInstallment,
} from '@/modules/fixed-expenses/domain/repositories/fixed-expenses.repository.interface'
import type {
  EstimatePropagation,
  InstallmentAmountUpdate,
  ScheduleEntry,
  ScheduleInstallment,
} from '@/modules/fixed-expenses/domain/schedule'
import { extendRecurring as nextRecurringEntries } from '@/modules/fixed-expenses/domain/schedule'

const expenseColumns = {
  id: fixedExpenses.id,
  name: fixedExpenses.name,
  kind: fixedExpenses.kind,
  endedOn: fixedExpenses.endedOn,
  variableAmount: fixedExpenses.variableAmount,
  memberId: fixedExpenses.memberId,
  memberName: members.name,
  dueDay: fixedExpenses.dueDay,
  firstDueDate: fixedExpenses.firstDueDate,
  installmentsCount: fixedExpenses.installmentsCount,
  createdAt: fixedExpenses.createdAt,
}

const installmentColumns = {
  fixedExpenseId: fixedExpenseInstallments.fixedExpenseId,
  number: fixedExpenseInstallments.number,
  dueDate: fixedExpenseInstallments.dueDate,
  amount: fixedExpenseInstallments.amount,
  isEstimated: fixedExpenseInstallments.isEstimated,
  paidAt: fixedExpenseInstallments.paidAt,
}

export class FixedExpensesRepository implements IFixedExpensesRepository {
  constructor(private readonly db: typeof Db) {}

  async findOwnedActiveMember(memberId: string, userId: string): Promise<{ id: string } | null> {
    const [member] = await this.db
      .select({ id: members.id })
      .from(members)
      .where(and(eq(members.id, memberId), eq(members.userId, userId), isNull(members.deletedAt)))
      .limit(1)
    return member ?? null
  }

  async create(
    data: {
      userId: string
      memberId: string
      name: string
      kind: FixedExpenseKind
      variableAmount: boolean
      dueDay: number
      firstDueDate: string
      installmentsCount: number | null
    },
    schedule: (ScheduleEntry & { paidAt?: Date | null })[],
  ): Promise<{ id: string }> {
    return this.db.transaction(async tx => {
      const [created] = await tx
        .insert(fixedExpenses)
        .values(data)
        .returning({ id: fixedExpenses.id })

      await tx
        .insert(fixedExpenseInstallments)
        .values(schedule.map(entry => ({ ...entry, fixedExpenseId: created.id })))

      return created
    })
  }

  async findAllByUser(userId: string): Promise<FixedExpenseWithInstallments[]> {
    const expenses = await this.db
      .select(expenseColumns)
      .from(fixedExpenses)
      .innerJoin(members, eq(fixedExpenses.memberId, members.id))
      .where(eq(fixedExpenses.userId, userId))
      .orderBy(asc(fixedExpenses.createdAt))

    return this.attachInstallments(expenses)
  }

  async findByIdAndUser(id: string, userId: string): Promise<FixedExpenseWithInstallments | null> {
    const expenses = await this.db
      .select(expenseColumns)
      .from(fixedExpenses)
      .innerJoin(members, eq(fixedExpenses.memberId, members.id))
      .where(and(eq(fixedExpenses.id, id), eq(fixedExpenses.userId, userId)))
      .limit(1)

    const [expense] = await this.attachInstallments(expenses)
    return expense ?? null
  }

  async update(
    id: string,
    userId: string,
    data: { name?: string; memberId?: string },
  ): Promise<void> {
    await this.db
      .update(fixedExpenses)
      .set(data)
      .where(and(eq(fixedExpenses.id, id), eq(fixedExpenses.userId, userId)))
  }

  async delete(id: string, userId: string): Promise<void> {
    await this.db
      .delete(fixedExpenses)
      .where(and(eq(fixedExpenses.id, id), eq(fixedExpenses.userId, userId)))
  }

  async updateInstallment(
    fixedExpenseId: string,
    number: number,
    patch: InstallmentPatch,
    propagation: EstimatePropagation | InstallmentAmountUpdate[] | null,
  ): Promise<void> {
    await this.db.transaction(async tx => {
      if (Object.keys(patch).length > 0) {
        await tx
          .update(fixedExpenseInstallments)
          .set(patch)
          .where(
            and(
              eq(fixedExpenseInstallments.fixedExpenseId, fixedExpenseId),
              eq(fixedExpenseInstallments.number, number),
            ),
          )
      }

      // Guards re-check the snapshot rule so a concurrent confirmation/payment is never overwritten
      if (Array.isArray(propagation)) {
        for (const update of propagation) {
          await tx
            .update(fixedExpenseInstallments)
            .set({ amount: update.amount })
            .where(
              and(
                eq(fixedExpenseInstallments.fixedExpenseId, fixedExpenseId),
                eq(fixedExpenseInstallments.number, update.number),
                eq(fixedExpenseInstallments.isEstimated, true),
                isNull(fixedExpenseInstallments.paidAt),
              ),
            )
        }
      } else if (propagation) {
        await tx
          .update(fixedExpenseInstallments)
          .set({ amount: propagation.amount })
          .where(
            and(
              eq(fixedExpenseInstallments.fixedExpenseId, fixedExpenseId),
              propagation.onlyEstimated === false
                ? undefined
                : eq(fixedExpenseInstallments.isEstimated, true),
              isNull(fixedExpenseInstallments.paidAt),
              inArray(fixedExpenseInstallments.number, propagation.numbers),
            ),
          )
      }
    })
  }

  async markOverdueAsPaid(
    fixedExpenseId: string,
    untilDate: string,
    paidAt: Date,
  ): Promise<number> {
    const updated = await this.db
      .update(fixedExpenseInstallments)
      .set({ paidAt })
      .where(
        and(
          eq(fixedExpenseInstallments.fixedExpenseId, fixedExpenseId),
          lte(fixedExpenseInstallments.dueDate, untilDate),
          isNull(fixedExpenseInstallments.paidAt),
        ),
      )
      .returning({ id: fixedExpenseInstallments.id })
    return updated.length
  }

  async findMemberInstallmentsInRange(
    memberId: string,
    userId: string,
    fromDate: string,
    toDate: string,
  ): Promise<MemberMonthInstallment[]> {
    const rows = await this.db
      .select({
        ...installmentColumns,
        name: fixedExpenses.name,
        kind: fixedExpenses.kind,
        variableAmount: fixedExpenses.variableAmount,
        installmentsCount: fixedExpenses.installmentsCount,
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

    return rows.map(row => ({
      fixedExpenseId: row.fixedExpenseId,
      name: row.name,
      kind: row.kind,
      variableAmount: row.variableAmount,
      installmentsCount: row.installmentsCount,
      installment: toScheduleInstallment(row),
    }))
  }

  async extendRecurring(userId: string, untilDate: string): Promise<void> {
    const recurring = await this.db
      .select({
        id: fixedExpenses.id,
        dueDay: fixedExpenses.dueDay,
        firstDueDate: fixedExpenses.firstDueDate,
        variableAmount: fixedExpenses.variableAmount,
      })
      .from(fixedExpenses)
      .where(
        and(
          eq(fixedExpenses.userId, userId),
          eq(fixedExpenses.kind, 'recurring'),
          isNull(fixedExpenses.endedOn),
        ),
      )
    if (recurring.length === 0) return

    const existing = await this.db
      .select({
        fixedExpenseId: fixedExpenseInstallments.fixedExpenseId,
        number: fixedExpenseInstallments.number,
        amount: fixedExpenseInstallments.amount,
        isEstimated: fixedExpenseInstallments.isEstimated,
      })
      .from(fixedExpenseInstallments)
      .where(
        inArray(
          fixedExpenseInstallments.fixedExpenseId,
          recurring.map(r => r.id),
        ),
      )

    const missing = recurring.flatMap(expense =>
      nextRecurringEntries({
        firstDueDate: expense.firstDueDate,
        dueDay: expense.dueDay,
        existing: existing.filter(i => i.fixedExpenseId === expense.id),
        untilDate,
        variableAmount: expense.variableAmount,
      }).map(entry => ({ ...entry, fixedExpenseId: expense.id })),
    )
    if (missing.length === 0) return

    // Concurrent readers may race to generate the same month: the unique (expense, number) wins
    await this.db.insert(fixedExpenseInstallments).values(missing).onConflictDoNothing()
  }

  async applyKindSwitch(
    id: string,
    data: { variableAmount: boolean; name?: string; memberId?: string },
    updates: InstallmentAmountUpdate[],
  ): Promise<void> {
    await this.db.transaction(async tx => {
      await tx.update(fixedExpenses).set(data).where(eq(fixedExpenses.id, id))
      for (const update of updates) {
        await tx
          .update(fixedExpenseInstallments)
          .set({ amount: update.amount, isEstimated: update.isEstimated })
          .where(
            and(
              eq(fixedExpenseInstallments.fixedExpenseId, id),
              eq(fixedExpenseInstallments.number, update.number),
              isNull(fixedExpenseInstallments.paidAt),
            ),
          )
      }
    })
  }

  async endRecurring(id: string, lastDueDate: string): Promise<void> {
    await this.db.transaction(async tx => {
      await tx.update(fixedExpenses).set({ endedOn: lastDueDate }).where(eq(fixedExpenses.id, id))
      await tx
        .delete(fixedExpenseInstallments)
        .where(
          and(
            eq(fixedExpenseInstallments.fixedExpenseId, id),
            gt(fixedExpenseInstallments.dueDate, lastDueDate),
            isNull(fixedExpenseInstallments.paidAt),
          ),
        )
    })
  }

  private async attachInstallments(
    expenses: FixedExpenseRecord[],
  ): Promise<FixedExpenseWithInstallments[]> {
    if (expenses.length === 0) return []

    const installments = await this.db
      .select(installmentColumns)
      .from(fixedExpenseInstallments)
      .where(
        inArray(
          fixedExpenseInstallments.fixedExpenseId,
          expenses.map(e => e.id),
        ),
      )
      .orderBy(asc(fixedExpenseInstallments.number))

    const byExpense = new Map<string, ScheduleInstallment[]>()
    for (const row of installments) {
      const list = byExpense.get(row.fixedExpenseId) ?? []
      list.push(toScheduleInstallment(row))
      byExpense.set(row.fixedExpenseId, list)
    }

    return expenses.map(expense => ({
      ...expense,
      installments: byExpense.get(expense.id) ?? [],
    }))
  }
}

function toScheduleInstallment(row: {
  number: number
  dueDate: string
  amount: number
  isEstimated: boolean
  paidAt: Date | null
}): ScheduleInstallment {
  return {
    number: row.number,
    dueDate: row.dueDate,
    amount: row.amount,
    isEstimated: row.isEstimated,
    paidAt: row.paidAt,
  }
}
