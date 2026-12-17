import type { FastifyBaseLogger, FastifyReply } from 'fastify'

import type { DeleteFixedExpenseUseCase } from '@/modules/fixed-expenses/application/use-cases/delete-fixed-expense/delete-fixed-expense.use-case'
import { handleFixedExpenseError } from '@/modules/fixed-expenses/http/controllers/handle-fixed-expense-error'

export class DeleteFixedExpenseController {
  constructor(private readonly useCase: DeleteFixedExpenseUseCase) {}

  async handle(id: string, userId: string, reply: FastifyReply, log: FastifyBaseLogger) {
    try {
      await this.useCase.execute(id, userId)
      return reply.status(200).send({ message: 'Despesa fixa excluída' })
    } catch (err) {
      return handleFixedExpenseError(err, reply, log, 'Falha ao excluir despesa fixa')
    }
  }
}
