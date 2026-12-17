import type { FastifyBaseLogger, FastifyReply } from 'fastify'

import type { EndRecurringFixedExpenseUseCase } from '@/modules/fixed-expenses/application/use-cases/end-recurring-fixed-expense/end-recurring-fixed-expense.use-case'
import { handleFixedExpenseError } from '@/modules/fixed-expenses/http/controllers/handle-fixed-expense-error'
import type { EndRecurringInput } from '@/modules/fixed-expenses/http/dto/fixed-expenses.dto'

export class EndRecurringFixedExpenseController {
  constructor(private readonly useCase: EndRecurringFixedExpenseUseCase) {}

  async handle(
    id: string,
    body: EndRecurringInput,
    userId: string,
    reply: FastifyReply,
    log: FastifyBaseLogger,
  ) {
    try {
      await this.useCase.execute(id, userId, body)
      return reply.status(200).send({ message: 'Despesa recorrente encerrada' })
    } catch (err) {
      return handleFixedExpenseError(err, reply, log, 'Falha ao encerrar despesa recorrente')
    }
  }
}
