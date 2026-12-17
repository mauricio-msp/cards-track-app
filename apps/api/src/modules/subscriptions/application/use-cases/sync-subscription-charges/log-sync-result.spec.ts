import { DrizzleQueryError } from 'drizzle-orm'
import { describe, expect, it, vi } from 'vitest'

import { logSyncResult, toSafeError } from './log-sync-result'

describe('toSafeError', () => {
  it('drops the SQL params of a failed query and keeps the driver cause', () => {
    const cause = Object.assign(new Error('duplicate key value violates unique constraint'), {
      code: '23505',
    })
    const error = new DrizzleQueryError(
      'insert into "purchases" ...',
      ['Streaming Premium', 3990],
      cause,
    )

    const safe = toSafeError(error)

    expect(safe).toEqual({
      name: 'DrizzleQueryError',
      code: '23505',
      message: 'duplicate key value violates unique constraint',
    })
    expect(JSON.stringify(safe)).not.toMatch(/Streaming Premium|3990/)
  })

  it('uses a generic message for a failed query without cause', () => {
    expect(toSafeError(new DrizzleQueryError('select 1', ['secret']))).toEqual({
      name: 'DrizzleQueryError',
      code: undefined,
      message: 'Query failed',
    })
  })

  it('keeps name and message of other errors', () => {
    expect(toSafeError(new RangeError('bad period'))).toEqual({
      name: 'RangeError',
      message: 'bad period',
    })
    expect(toSafeError('boom')).toEqual({ name: 'UnknownError', message: 'boom' })
  })
})

describe('logSyncResult', () => {
  it('logs one safe error per failure and a summary', () => {
    const log = { info: vi.fn(), error: vi.fn() }
    const failure = new DrizzleQueryError('insert ...', ['Streaming', 3990], new Error('timeout'))

    logSyncResult(
      log,
      {
        created: 2,
        failed: 1,
        failures: [{ subscriptionId: 'sub-1', period: '2026-12', error: failure }],
      },
      { userId: 'user-1', startedAt: Date.now(), source: 'request' },
    )

    expect(log.error).toHaveBeenCalledWith(
      {
        source: 'request',
        subscriptionId: 'sub-1',
        period: '2026-12',
        err: { name: 'DrizzleQueryError', code: undefined, message: 'timeout' },
      },
      'subscription charge sync failed',
    )
    expect(log.info).toHaveBeenCalledWith(
      expect.objectContaining({ source: 'request', userId: 'user-1', created: 2, failed: 1 }),
      'subscription charges synced',
    )
  })
})
