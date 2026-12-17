import type { FastifyBaseLogger, FastifyReply } from 'fastify'

import type { CreateFixedExpenseUseCase } from '@/modules/fixed-expenses/application/use-cases/create-fixed-expense/create-fixed-expense.use-case'
import { handleFixedExpenseError } from '@/modules/fixed-expenses/http/controllers/handle-fixed-expense-error'
import type { CreateFixedExpenseInput } from '@/modules/fixed-expenses/http/dto/fixed-expenses.dto'

export class CreateFixedExpenseController {
  constructor(private readonly useCase: CreateFixedExpenseUseCase) {}

  async handle(
    body: CreateFixedExpenseInput,
    userId: string,
    reply: FastifyReply,
    log: FastifyBaseLogger,
  ) {
    try {
      const fixedExpense = await this.useCase.execute(userId, body)
      return reply.status(201).send({ fixedExpense })
    } catch (err) {
      return handleFixedExpenseError(err, reply, log, 'Falha ao criar despesa fixa')
    }
  }
}
