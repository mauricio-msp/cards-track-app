import {
  boolean,
  date,
  foreignKey,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core'
import { uuidv7 } from 'uuidv7'

import { users } from '@/db/schema/auth/users'
import { members } from '@/db/schema/members'

// 'installment' = N installments (financing, consortium); 'recurring' = every month with no end
// (internet, rent, phone) — its installments are generated ahead on demand
export const fixedExpenseKind = pgEnum('fixed_expense_kind', ['installment', 'recurring'])
export type FixedExpenseKind = (typeof fixedExpenseKind.enumValues)[number]

// Expense paid outside any card (financing, consortium, bank slips, monthly bills)
export const fixedExpenses = pgTable(
  'fixed_expenses',
  {
    id: text('id')
      .primaryKey()
      .$defaultFn(() => uuidv7()),

    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),

    memberId: text('member_id')
      .notNull()
      .references(() => members.id, { onDelete: 'cascade' }),

    name: text('name').notNull(),
    kind: fixedExpenseKind('kind').notNull().default('installment'),
    dueDay: integer('due_day').notNull(),
    firstDueDate: date('first_due_date').notNull(),
    // Null for recurring expenses (no fixed number of installments)
    installmentsCount: integer('installments_count'),
    // Recurring only: last due date kept after the user ended it (no more generation)
    endedOn: date('ended_on'),
    // Recurring only: the amount changes every month (power, water bills) — months without the
    // real value stay estimated by the average of the latest confirmed ones
    variableAmount: boolean('variable_amount').notNull().default(false),

    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  table => [
    index('fixed_expenses_user_id_idx').on(table.userId),
    index('fixed_expenses_member_id_idx').on(table.memberId),
  ],
)

export const fixedExpenseInstallments = pgTable(
  'fixed_expense_installments',
  {
    id: text('id')
      .primaryKey()
      .$defaultFn(() => uuidv7()),

    fixedExpenseId: text('fixed_expense_id').notNull(),

    number: integer('number').notNull(),
    dueDate: date('due_date').notNull(),
    amount: integer('amount').notNull(),
    // true while the real amount is unknown and the value is a projection of the last known one
    isEstimated: boolean('is_estimated').notNull().default(true),
    paidAt: timestamp('paid_at'),

    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  table => [
    uniqueIndex('fixed_expense_installments_expense_number_unique').on(
      table.fixedExpenseId,
      table.number,
    ),
    index('fixed_expense_installments_due_date_idx').on(table.dueDate),
    // Explicit name: the generated one has 64 chars and Postgres truncates identifiers to 63,
    // which made every `drizzle-kit push` see a phantom diff and recreate this FK.
    foreignKey({
      name: 'fixed_expense_installments_fixed_expense_id_fixed_expenses_id_f',
      columns: [table.fixedExpenseId],
      foreignColumns: [fixedExpenses.id],
    }).onDelete('cascade'),
  ],
)
