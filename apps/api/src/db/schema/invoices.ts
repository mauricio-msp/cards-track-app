import { date, index, integer, pgTable, text, timestamp, uniqueIndex } from 'drizzle-orm/pg-core'
import { uuidv7 } from 'uuidv7'

import { cards } from '@/db/schema'

export const invoices = pgTable(
  'invoices',
  {
    id: text('id')
      .primaryKey()
      .$defaultFn(() => uuidv7()),

    cardId: text('card_id')
      .notNull()
      .references(() => cards.id, { onDelete: 'cascade' }),

    month: integer('month').notNull(), // 0-11
    year: integer('year').notNull(),
    dueDate: timestamp('due_date').notNull(),
    // Legacy, not maintained by any flow — invoice status is always derived on read.
    status: text('status', { enum: ['open', 'closed', 'paid'] }).default('open'),
    // Manual closing date (YYYY-MM-DD). Null = closes by the card's regular rule.
    closedAt: date('closed_at'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  table => [
    uniqueIndex('card_month_year_idx').on(table.cardId, table.month, table.year),
    index('invoices_card_id_idx').on(table.cardId),
  ],
)
