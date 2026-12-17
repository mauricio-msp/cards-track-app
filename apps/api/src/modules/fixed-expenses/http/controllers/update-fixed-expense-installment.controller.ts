import type { FastifyBaseLogger, FastifyReply } from 'fastify'

import type { UpdateFixedExpenseInstallmentUseCase } from '@/modules/fixed-expenses/application/use-cases/update-fixed-expense-installment/update-fixed-expense-installment.use-case'
import { handleFixedExpenseError } from '@/modules/fixed-expenses/http/controllers/handle-fixed-expense-error'
import type { UpdateFixedExpenseInstallmentInput } from '@/modules/fixed-expenses/http/dto/fixed-expenses.dto'

export class UpdateFixedExpenseInstallmentController {
  constructor(private readonly useCase: UpdateFixedExpenseInstallmentUseCase) {}

  async handle(
    id: string,
    number: number,
    body: UpdateFixedExpenseInstallmentInput,
    userId: string,
    reply: FastifyReply,
    log: FastifyBaseLogger,
  ) {
    try {
      await this.useCase.execute(id, number, userId, body)
      return reply.status(200).send({ message: 'Parcela atualizada' })
    } catch (err) {
      return handleFixedExpenseError(err, reply, log, 'Falha ao atualizar parcela')
    }
  }
}
