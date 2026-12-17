import {
  boolean,
  date,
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

// Which member represents the user in the projection ("my part" of the card spend)
export const incomeSettings = pgTable('income_settings', {
  userId: text('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  memberId: text('member_id').references(() => members.id, { onDelete: 'set null' }),
  // Withhold INSS + IRRF from the gross salary (CLT); off = gross minus fixed deductions only
  calculateTaxes: boolean('calculate_taxes').notNull().default(true),
  dependents: integer('dependents').notNull().default(0), // IRRF dependents
  // Salary pay day; null = last business day of the month
  salaryPayDay: integer('salary_pay_day'),
  // Day 1 of the month the emergency reserve was informed for: the cash flow starts there
  balanceDate: date('balance_date'),
  // Emergency reserve balance (cents) on balanceDate: covers shortfalls; null = not tracked
  emergencyReserve: integer('emergency_reserve'),
  // On salary day, what is left in the account goes to the emergency reserve
  saveSurplus: boolean('save_surplus').notNull().default(true),
  // Annual CDI rate in hundredths of a percent (1490 = 14.90%); null = the reserve does not yield
  cdiAnnualRate: integer('cdi_annual_rate'),
  // Share of the CDI the reserve earns, hundredths of a percent (10000 = 100%)
  cdiPercentage: integer('cdi_percentage'),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
})

// Gross salary history: each row is valid from its effective month until the next one
export const salaries = pgTable(
  'salaries',
  {
    id: text('id')
      .primaryKey()
      .$defaultFn(() => uuidv7()),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    grossAmount: integer('gross_amount').notNull(),
    effectiveMonth: integer('effective_month').notNull(), // 0-11
    effectiveYear: integer('effective_year').notNull(),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  table => [
    uniqueIndex('salaries_user_effective_unique').on(
      table.userId,
      table.effectiveYear,
      table.effectiveMonth,
    ),
  ],
)

export const incomeDeductions = pgTable(
  'income_deductions',
  {
    id: text('id')
      .primaryKey()
      .$defaultFn(() => uuidv7()),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    amount: integer('amount').notNull(),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  table => [index('income_deductions_user_id_idx').on(table.userId)],
)

export const extraIncomeKind = pgEnum('extra_income_kind', [
  'vacation',
  'thirteenth',
  'fgts_birthday',
  'other',
])
export type ExtraIncomeKind = (typeof extraIncomeKind.enumValues)[number]

export const extraIncomes = pgTable(
  'extra_incomes',
  {
    id: text('id')
      .primaryKey()
      .$defaultFn(() => uuidv7()),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    kind: extraIncomeKind('kind').notNull(),
    description: text('description'),
    month: integer('month').notNull(), // 0-11 — payment month
    year: integer('year').notNull(),
    amount: integer('amount').notNull(), // net amount received
    // Vacation period (kind = vacation): those days leave the regular salary of their months
    startDate: date('start_date'),
    endDate: date('end_date'),
    // Day of the month it is received (null = default by kind; vacation uses its period)
    receivedDay: integer('received_day'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  table => [index('extra_incomes_user_period_idx').on(table.userId, table.year, table.month)],
)
