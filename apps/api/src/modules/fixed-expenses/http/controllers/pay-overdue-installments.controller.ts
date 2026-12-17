import type { FastifyBaseLogger, FastifyReply } from 'fastify'

import type { PayOverdueInstallmentsUseCase } from '@/modules/fixed-expenses/application/use-cases/pay-overdue-installments/pay-overdue-installments.use-case'
import { handleFixedExpenseError } from '@/modules/fixed-expenses/http/controllers/handle-fixed-expense-error'

export class PayOverdueInstallmentsController {
  constructor(private readonly useCase: PayOverdueInstallmentsUseCase) {}

  async handle(id: string, userId: string, reply: FastifyReply, log: FastifyBaseLogger) {
    try {
      const result = await this.useCase.execute(id, userId)
      return reply.status(200).send(result)
    } catch (err) {
      return handleFixedExpenseError(err, reply, log, 'Falha ao marcar parcelas vencidas')
    }
  }
}
