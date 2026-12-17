import { db } from '@/db'

import { backfillSubscriptionBillingPeriod } from './backfill-subscription-billing-period'

async function main(): Promise<number> {
  const { subscriptionsUpdated, chargesUpdated, duplicates } =
    await backfillSubscriptionBillingPeriod(db)

  console.log('backfill done', { subscriptionsUpdated, chargesUpdated })

  if (duplicates.length === 0) {
    console.log('no duplicate charges - unique index can be enabled')
    return 0
  }

  console.log(`${duplicates.length} duplicate charge group(s) - resolve before enabling the index:`)
  for (const group of duplicates) {
    console.log(`\nsubscription ${group.subscriptionId} - period ${group.billingPeriod}`)
    for (const charge of group.charges) {
      console.log(`  purchase ${charge.id}  ${charge.purchaseDate}  ${charge.description}`)
    }
  }
  return 2
}

main()
  .catch(err => {
    console.error(err)
    return 1
  })
  .then(async code => {
    await db.$client.end()
    process.exit(code)
  })
