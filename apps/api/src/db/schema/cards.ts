import { index, integer, pgEnum, pgTable, text, timestamp } from 'drizzle-orm/pg-core'
import { uuidv7 } from 'uuidv7'

import { users } from '@/db/schema'

export const anticipationMode = pgEnum('anticipation_mode', ['none', 'gap', 'tail'])

export const cards = pgTable(
  'cards',
  {
    id: text('id')
      .primaryKey()
      .$defaultFn(() => uuidv7()),

    ownerUserId: text('owner_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),

    name: text('name').notNull(),
    limit: integer('limit').notNull(),
    closingOffsetDays: integer('closing_offset_days').notNull(),
    dueDay: integer('due_day').notNull(),
    anticipationMode: anticipationMode('anticipation_mode').notNull().default('gap'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    // Archived card: hidden from lists/actions, its history (invoices, purchases) is kept
    deletedAt: timestamp('deleted_at'),
  },
  table => [index('cards_owner_user_id_idx').on(table.ownerUserId)],
)
