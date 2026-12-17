import type { FastifyBaseLogger, FastifyReply } from 'fastify'

import type { UpdateFixedExpenseUseCase } from '@/modules/fixed-expenses/application/use-cases/update-fixed-expense/update-fixed-expense.use-case'
import { handleFixedExpenseError } from '@/modules/fixed-expenses/http/controllers/handle-fixed-expense-error'
import type { UpdateFixedExpenseInput } from '@/modules/fixed-expenses/http/dto/fixed-expenses.dto'

export class UpdateFixedExpenseController {
  constructor(private readonly useCase: UpdateFixedExpenseUseCase) {}

  async handle(
    id: string,
    body: UpdateFixedExpenseInput,
    userId: string,
    reply: FastifyReply,
    log: FastifyBaseLogger,
  ) {
    try {
      await this.useCase.execute(id, userId, body)
      return reply.status(200).send({ message: 'Despesa fixa atualizada' })
    } catch (err) {
      return handleFixedExpenseError(err, reply, log, 'Falha ao atualizar despesa fixa')
    }
  }
}
