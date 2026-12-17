import type { FastifyBaseLogger, FastifyReply } from 'fastify'

import type { RevertAnticipationUseCase } from '@/modules/purchases/application/use-cases/revert-anticipation/revert-anticipation.use-case'
import {
  AnticipatedInstallmentPaidError,
  AnticipationInvoiceClosedError,
  NoAnticipatedInstallmentsError,
  PurchaseNotFoundError,
} from '@/modules/purchases/domain/errors/purchases.errors'

export class RevertAnticipationController {
  constructor(private readonly useCase: RevertAnticipationUseCase) {}

  async handle(pmId: string, userId: string, reply: FastifyReply, log: FastifyBaseLogger) {
    try {
      const result = await this.useCase.execute(pmId, userId)
      return reply.send({ message: 'Antecipação desfeita com sucesso', ...result })
    } catch (err) {
      if (err instanceof PurchaseNotFoundError || err instanceof NoAnticipatedInstallmentsError)
        return reply.status(404).send({ message: err.message })
      if (
        err instanceof AnticipationInvoiceClosedError ||
        err instanceof AnticipatedInstallmentPaidError
      )
        return reply.status(400).send({ message: err.message })
      log.error(err)
      return reply.status(500).send({ message: 'Erro ao desfazer antecipação' })
    }
  }
}
