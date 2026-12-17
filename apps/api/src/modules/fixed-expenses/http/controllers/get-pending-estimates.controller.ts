import type { FastifyBaseLogger, FastifyReply } from 'fastify'

import type { GetPendingEstimatesUseCase } from '@/modules/fixed-expenses/application/use-cases/get-pending-estimates/get-pending-estimates.use-case'
import { handleFixedExpenseError } from '@/modules/fixed-expenses/http/controllers/handle-fixed-expense-error'

export class GetPendingEstimatesController {
  constructor(private readonly useCase: GetPendingEstimatesUseCase) {}

  async handle(userId: string, reply: FastifyReply, log: FastifyBaseLogger) {
    try {
      const items = await this.useCase.execute(userId)
      return reply.status(200).send({ items })
    } catch (err) {
      return handleFixedExpenseError(err, reply, log, 'Falha ao listar valores estimados')
    }
  }
}
