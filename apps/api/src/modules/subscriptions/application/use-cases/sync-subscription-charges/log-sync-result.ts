import { DrizzleQueryError } from 'drizzle-orm'

import type { SyncResult } from './sync-subscription-charges.use-case'

type SyncLogger = {
  info: (obj: object, msg: string) => void
  error: (obj: object, msg: string) => void
}

/**
 * Log-safe view of an error. A failed query's message carries the SQL params, which for
 * a charge include the subscription name and amount - personal financial data that must
 * not reach the logs. Only the driver's own cause (e.g. a constraint violation) is kept.
 */
export function toSafeError(error: unknown): { name: string; code?: string; message: string } {
  if (error instanceof DrizzleQueryError) {
    const cause = error.cause as (Error & { code?: string }) | undefined
    return {
      // drizzle leaves `name` as the generic 'Error'
      name: 'DrizzleQueryError',
      code: cause?.code,
      message: cause?.message ?? 'Query failed',
    }
  }
  if (error instanceof Error) return { name: error.name, message: error.message }
  return { name: 'UnknownError', message: String(error) }
}

/** One error line per failed charge plus a summary line - shared by the route and the job. */
export function logSyncResult(
  log: SyncLogger,
  { created, failed, failures }: SyncResult,
  context: { userId?: string; startedAt: number; source: 'request' | 'job' },
): void {
  for (const { subscriptionId, period, error } of failures) {
    log.error(
      { source: context.source, subscriptionId, period, err: toSafeError(error) },
      'subscription charge sync failed',
    )
  }
  log.info(
    {
      source: context.source,
      userId: context.userId,
      created,
      failed,
      durationMs: Date.now() - context.startedAt,
    },
    'subscription charges synced',
  )
}
