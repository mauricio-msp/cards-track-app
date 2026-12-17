import type { FastifyBaseLogger, FastifyReply } from 'fastify'

import type { GetMemberFixedExpensesUseCase } from '@/modules/fixed-expenses/application/use-cases/get-member-fixed-expenses/get-member-fixed-expenses.use-case'
import { handleFixedExpenseError } from '@/modules/fixed-expenses/http/controllers/handle-fixed-expense-error'
import type { MemberFixedExpensesQuery } from '@/modules/fixed-expenses/http/dto/fixed-expenses.dto'

export class GetMemberFixedExpensesController {
  constructor(private readonly useCase: GetMemberFixedExpensesUseCase) {}

  async handle(
    memberId: string,
    query: MemberFixedExpensesQuery,
    userId: string,
    reply: FastifyReply,
    log: FastifyBaseLogger,
  ) {
    try {
      const items = await this.useCase.execute(memberId, userId, query)
      return reply.status(200).send({ items })
    } catch (err) {
      return handleFixedExpenseError(err, reply, log, 'Falha ao buscar despesas fixas do membro')
    }
  }
}
