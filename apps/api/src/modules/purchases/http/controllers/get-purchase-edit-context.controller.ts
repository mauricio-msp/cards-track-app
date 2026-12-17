import type { FastifyBaseLogger, FastifyReply } from 'fastify'

import type { GetPurchaseEditContextUseCase } from '@/modules/purchases/application/use-cases/get-purchase-edit-context/get-purchase-edit-context.use-case'
import { PurchaseNotFoundError } from '@/modules/purchases/domain/errors/purchases.errors'

export class GetPurchaseEditContextController {
  constructor(private readonly useCase: GetPurchaseEditContextUseCase) {}

  async handle(pmId: string, userId: string, reply: FastifyReply, log: FastifyBaseLogger) {
    try {
      return reply.send(await this.useCase.execute(pmId, userId))
    } catch (err) {
      if (err instanceof PurchaseNotFoundError)
        return reply.status(404).send({ message: err.message })
      log.error(err)
      return reply.status(500).send({ message: 'Erro ao carregar a compra para edição' })
    }
  }
}
