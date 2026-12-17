import type { FastifyBaseLogger, FastifyReply } from 'fastify'

import type { GetFixedExpenseUseCase } from '@/modules/fixed-expenses/application/use-cases/get-fixed-expense/get-fixed-expense.use-case'
import { handleFixedExpenseError } from '@/modules/fixed-expenses/http/controllers/handle-fixed-expense-error'

export class GetFixedExpenseController {
  constructor(private readonly useCase: GetFixedExpenseUseCase) {}

  async handle(id: string, userId: string, reply: FastifyReply, log: FastifyBaseLogger) {
    try {
      const result = await this.useCase.execute(id, userId)
      return reply.status(200).send(result)
    } catch (err) {
      return handleFixedExpenseError(err, reply, log, 'Falha ao buscar despesa fixa')
    }
  }
}
