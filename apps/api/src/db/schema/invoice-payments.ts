import { date, index, integer, pgTable, text, timestamp } from 'drizzle-orm/pg-core'
import { uuidv7 } from 'uuidv7'

import { invoices } from '@/db/schema/invoices'

// Partial payment made by the card owner towards an invoice before it closes.
// Reduces the invoice net total and frees card limit; does not affect member split.
export const invoicePayments = pgTable(
  'invoice_payments',
  {
    id: text('id')
      .primaryKey()
      .$defaultFn(() => uuidv7()),

    invoiceId: text('invoice_id')
      .notNull()
      .references(() => invoices.id, { onDelete: 'cascade' }),

    amount: integer('amount').notNull(), // cents
    paidAt: date('paid_at').notNull(), // YYYY-MM-DD
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  table => [index('invoice_payments_invoice_id_idx').on(table.invoiceId)],
)
