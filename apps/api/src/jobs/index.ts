import { schedule } from 'node-cron'

import { db } from '@/db'
import {
  logSyncResult,
  toSafeError,
} from '@/modules/subscriptions/application/use-cases/sync-subscription-charges/log-sync-result'
import { SyncSubscriptionChargesUseCase } from '@/modules/subscriptions/application/use-cases/sync-subscription-charges/sync-subscription-charges.use-case'
import { SubscriptionsRepository } from '@/modules/subscriptions/infra/subscriptions.repository'

type JobLogger = {
  info: (obj: object | string, msg?: string) => void
  error: (obj: object | string, msg?: string) => void
}

export function startJobs(log: JobLogger) {
  const syncCharges = new SyncSubscriptionChargesUseCase(new SubscriptionsRepository(db))

  // Daily backup of the on-demand sync (POST /api/subscriptions/sync), for every user.
  schedule('0 18 * * *', async () => {
    const startedAt = Date.now()
    try {
      logSyncResult(log, await syncCharges.execute(), { startedAt, source: 'job' })
    } catch (err) {
      log.error({ err: toSafeError(err) }, '[job] sync-subscription-charges crashed')
    }
  })

  log.info('[jobs] scheduled: sync-subscription-charges (daily 18:00)')
}
