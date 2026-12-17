import type { FastifyBaseLogger, FastifyReply } from 'fastify'

import type { GetFixedExpensesUseCase } from '@/modules/fixed-expenses/application/use-cases/get-fixed-expenses/get-fixed-expenses.use-case'
import { handleFixedExpenseError } from '@/modules/fixed-expenses/http/controllers/handle-fixed-expense-error'

export class GetFixedExpensesController {
  constructor(private readonly useCase: GetFixedExpensesUseCase) {}

  async handle(userId: string, reply: FastifyReply, log: FastifyBaseLogger) {
    try {
      const fixedExpenses = await this.useCase.execute(userId)
      return reply.status(200).send({ fixedExpenses })
    } catch (err) {
      return handleFixedExpenseError(err, reply, log, 'Falha ao listar despesas fixas')
    }
  }
}
