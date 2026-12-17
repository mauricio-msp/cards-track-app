import { and, isNotNull, isNull, sql } from 'drizzle-orm'

import type { db as Db } from '@/db'
import { purchases, subscriptions } from '@/db/schema'

export type SubscriptionChargeRow = {
  id: string
  subscriptionId: string | null
  billingPeriod: string | null
  description: string
  purchaseDate: string
}

export type DuplicateCharge = {
  subscriptionId: string
  billingPeriod: string
  charges: Pick<SubscriptionChargeRow, 'id' | 'description' | 'purchaseDate'>[]
}

/**
 * Groups of charges sharing the same subscription and billing period - they would
 * violate the `(subscription_id, billing_period)` unique index. Rows without a
 * subscription or a period are not charges and are ignored.
 */
export function findDuplicateCharges(rows: SubscriptionChargeRow[]): DuplicateCharge[] {
  const groups = new Map<string, DuplicateCharge>()

  for (const row of rows) {
    if (!row.subscriptionId || !row.billingPeriod) continue
    const key = `${row.subscriptionId}|${row.billingPeriod}`
    const group = groups.get(key) ?? {
      subscriptionId: row.subscriptionId,
      billingPeriod: row.billingPeriod,
      charges: [],
    }
    group.charges.push({ id: row.id, description: row.description, purchaseDate: row.purchaseDate })
    groups.set(key, group)
  }

  return [...groups.values()]
    .filter(g => g.charges.length > 1)
    .sort(
      (a, b) =>
        a.billingPeriod.localeCompare(b.billingPeriod) ||
        a.subscriptionId.localeCompare(b.subscriptionId),
    )
}

export class BackfillAlreadyAppliedError extends Error {
  constructor() {
    super(
      'Subscription charges already have a billing period - this one-shot backfill already ran ' +
        'and running it again would reset reactivated subscriptions (active_since).',
    )
    this.name = 'BackfillAlreadyAppliedError'
  }
}

/**
 * One-shot migration of the columns added for subscription charge sync. Refuses to run
 * once any subscription charge has a billing period (backfill done, or sync already
 * generating charges): `active_since` of a reactivated subscription and the period fixed
 * at generation must never be overwritten. Never deletes data - duplicates are only
 * reported.
 */
export async function backfillSubscriptionBillingPeriod(db: typeof Db): Promise<{
  subscriptionsUpdated: number
  chargesUpdated: number
  duplicates: DuplicateCharge[]
}> {
  return db.transaction(async tx => {
    const [alreadyFilled] = await tx
      .select({ id: purchases.id })
      .from(purchases)
      .where(and(isNotNull(purchases.subscriptionId), isNotNull(purchases.billingPeriod)))
      .limit(1)
    if (alreadyFilled) throw new BackfillAlreadyAppliedError()

    const subs = await tx
      .update(subscriptions)
      .set({ activeSince: sql`${subscriptions.createdAt}` })
      .returning({ id: subscriptions.id })

    const charges = await tx
      .update(purchases)
      .set({ billingPeriod: sql`to_char(${purchases.purchaseDate}, 'YYYY-MM')` })
      .where(and(isNotNull(purchases.subscriptionId), isNull(purchases.billingPeriod)))
      .returning({ id: purchases.id })

    const rows = await tx
      .select({
        id: purchases.id,
        subscriptionId: purchases.subscriptionId,
        billingPeriod: purchases.billingPeriod,
        description: purchases.description,
        purchaseDate: purchases.purchaseDate,
      })
      .from(purchases)
      .where(isNotNull(purchases.subscriptionId))

    return {
      subscriptionsUpdated: subs.length,
      chargesUpdated: charges.length,
      duplicates: findDuplicateCharges(rows),
    }
  })
}
