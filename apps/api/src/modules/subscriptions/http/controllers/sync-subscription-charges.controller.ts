import type { FastifyBaseLogger, FastifyReply } from 'fastify'

import {
  logSyncResult,
  toSafeError,
} from '@/modules/subscriptions/application/use-cases/sync-subscription-charges/log-sync-result'
import type { SyncSubscriptionChargesUseCase } from '@/modules/subscriptions/application/use-cases/sync-subscription-charges/sync-subscription-charges.use-case'

export class SyncSubscriptionChargesController {
  constructor(private readonly useCase: SyncSubscriptionChargesUseCase) {}

  async handle(userId: string, reply: FastifyReply, log: FastifyBaseLogger) {
    const startedAt = Date.now()
    try {
      const result = await this.useCase.execute({ userId })
      logSyncResult(log, result, { userId, startedAt, source: 'request' })
      return reply.status(200).send({ created: result.created, failed: result.failed })
    } catch (err) {
      log.error({ userId, err: toSafeError(err) }, 'subscription charge sync crashed')
      return reply.status(500).send({ message: 'Falha ao gerar cobranças de assinaturas' })
    }
  }
}
