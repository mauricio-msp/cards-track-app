import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod'
import { z } from 'zod'

import { authMiddleware } from '@/middleware/auth'
import type { CreateFixedExpenseController } from '@/modules/fixed-expenses/http/controllers/create-fixed-expense.controller'
import type { DeleteFixedExpenseController } from '@/modules/fixed-expenses/http/controllers/delete-fixed-expense.controller'
import type { EndRecurringFixedExpenseController } from '@/modules/fixed-expenses/http/controllers/end-recurring-fixed-expense.controller'
import type { GetFixedExpenseController } from '@/modules/fixed-expenses/http/controllers/get-fixed-expense.controller'
import type { GetFixedExpensesController } from '@/modules/fixed-expenses/http/controllers/get-fixed-expenses.controller'
import type { GetMemberFixedExpensesController } from '@/modules/fixed-expenses/http/controllers/get-member-fixed-expenses.controller'
import type { GetPendingEstimatesController } from '@/modules/fixed-expenses/http/controllers/get-pending-estimates.controller'
import type { PayOverdueInstallmentsController } from '@/modules/fixed-expenses/http/controllers/pay-overdue-installments.controller'
import type { UpdateFixedExpenseInstallmentController } from '@/modules/fixed-expenses/http/controllers/update-fixed-expense-installment.controller'
import type { UpdateFixedExpenseController } from '@/modules/fixed-expenses/http/controllers/update-fixed-expense.controller'
import {
  createFixedExpenseDto,
  endRecurringDto,
  fixedExpenseIdParams,
  fixedExpenseInstallmentParams,
  fixedExpenseSummaryResponse,
  installmentResponse,
  memberFixedExpenseItemResponse,
  memberFixedExpensesQueryDto,
  memberIdParams,
  pendingEstimateResponse,
  updateFixedExpenseDto,
  updateFixedExpenseInstallmentDto,
} from '@/modules/fixed-expenses/http/dto/fixed-expenses.dto'

type Controllers = {
  createFixedExpense: CreateFixedExpenseController
  getFixedExpenses: GetFixedExpensesController
  getFixedExpense: GetFixedExpenseController
  updateFixedExpense: UpdateFixedExpenseController
  deleteFixedExpense: DeleteFixedExpenseController
  updateFixedExpenseInstallment: UpdateFixedExpenseInstallmentController
  payOverdueInstallments: PayOverdueInstallmentsController
  getMemberFixedExpenses: GetMemberFixedExpensesController
  endRecurringFixedExpense: EndRecurringFixedExpenseController
  getPendingEstimates: GetPendingEstimatesController
}

const messageResponse = z.object({ message: z.string() })

// Surface the DTO's PT-BR message as-is (default prefixes "body/<field> ").
const schemaErrorFormatter = (errors: { message?: string }[]) =>
  new Error(errors[0]?.message ?? 'Dados inválidos')

export const fixedExpensesRoutes =
  (controllers: Controllers): FastifyPluginAsyncZod =>
  async app => {
    app.post(
      '/api/fixed-expenses',
      {
        preHandler: [authMiddleware],
        schemaErrorFormatter,
        schema: {
          summary: 'Criar despesa fixa (fora de cartão) com cronograma de parcelas',
          tags: ['Fixed Expenses'],
          body: createFixedExpenseDto,
          response: {
            201: z.object({ fixedExpense: z.object({ id: z.string() }) }),
            400: messageResponse,
            500: messageResponse,
          },
        },
      },
      (req, reply) => controllers.createFixedExpense.handle(req.body, req.user.id, reply, req.log),
    )

    app.get(
      '/api/fixed-expenses',
      {
        preHandler: [authMiddleware],
        schemaErrorFormatter,
        schema: {
          summary: 'Listar despesas fixas do usuário com resumo',
          tags: ['Fixed Expenses'],
          response: {
            200: z.object({ fixedExpenses: z.array(fixedExpenseSummaryResponse) }),
            500: messageResponse,
          },
        },
      },
      (req, reply) => controllers.getFixedExpenses.handle(req.user.id, reply, req.log),
    )

    app.get(
      '/api/fixed-expenses/pending-estimates',
      {
        preHandler: [authMiddleware],
        schemaErrorFormatter,
        schema: {
          summary: 'Contas de valor variável ainda estimadas que vencem em até 7 dias ou vencidas',
          tags: ['Fixed Expenses'],
          response: {
            200: z.object({ items: z.array(pendingEstimateResponse) }),
            500: messageResponse,
          },
        },
      },
      (req, reply) => controllers.getPendingEstimates.handle(req.user.id, reply, req.log),
    )

    app.get(
      '/api/fixed-expenses/members/:memberId',
      {
        preHandler: [authMiddleware],
        schemaErrorFormatter,
        schema: {
          summary: 'Parcelas de despesas fixas do membro no mês (month 0-based)',
          tags: ['Fixed Expenses'],
          params: memberIdParams,
          querystring: memberFixedExpensesQueryDto,
          response: {
            200: z.object({ items: z.array(memberFixedExpenseItemResponse) }),
            500: messageResponse,
          },
        },
      },
      (req, reply) =>
        controllers.getMemberFixedExpenses.handle(
          req.params.memberId,
          req.query,
          req.user.id,
          reply,
          req.log,
        ),
    )

    app.get(
      '/api/fixed-expenses/:id',
      {
        preHandler: [authMiddleware],
        schemaErrorFormatter,
        schema: {
          summary: 'Detalhe da despesa fixa com cronograma',
          tags: ['Fixed Expenses'],
          params: fixedExpenseIdParams,
          response: {
            200: z.object({
              fixedExpense: fixedExpenseSummaryResponse,
              installments: z.array(installmentResponse),
            }),
            404: messageResponse,
            500: messageResponse,
          },
        },
      },
      (req, reply) =>
        controllers.getFixedExpense.handle(req.params.id, req.user.id, reply, req.log),
    )

    app.patch(
      '/api/fixed-expenses/:id',
      {
        preHandler: [authMiddleware],
        schemaErrorFormatter,
        schema: {
          summary:
            'Atualizar nome/membro da despesa fixa ou trocar recorrente entre fixo e variável',
          tags: ['Fixed Expenses'],
          params: fixedExpenseIdParams,
          body: updateFixedExpenseDto,
          response: {
            200: messageResponse,
            400: messageResponse,
            404: messageResponse,
            422: messageResponse,
            500: messageResponse,
          },
        },
      },
      (req, reply) =>
        controllers.updateFixedExpense.handle(req.params.id, req.body, req.user.id, reply, req.log),
    )

    app.delete(
      '/api/fixed-expenses/:id',
      {
        preHandler: [authMiddleware],
        schemaErrorFormatter,
        schema: {
          summary: 'Excluir despesa fixa e suas parcelas',
          tags: ['Fixed Expenses'],
          params: fixedExpenseIdParams,
          response: { 200: messageResponse, 404: messageResponse, 500: messageResponse },
        },
      },
      (req, reply) =>
        controllers.deleteFixedExpense.handle(req.params.id, req.user.id, reply, req.log),
    )

    app.patch(
      '/api/fixed-expenses/:id/installments/:number',
      {
        preHandler: [authMiddleware],
        schemaErrorFormatter,
        schema: {
          summary: 'Atualizar valor, status de pagamento ou data (conta variável) de uma parcela',
          tags: ['Fixed Expenses'],
          params: fixedExpenseInstallmentParams,
          body: updateFixedExpenseInstallmentDto,
          response: {
            200: messageResponse,
            400: messageResponse,
            404: messageResponse,
            422: messageResponse,
            500: messageResponse,
          },
        },
      },
      (req, reply) =>
        controllers.updateFixedExpenseInstallment.handle(
          req.params.id,
          req.params.number,
          req.body,
          req.user.id,
          reply,
          req.log,
        ),
    )

    app.post(
      '/api/fixed-expenses/:id/pay-overdue',
      {
        preHandler: [authMiddleware],
        schemaErrorFormatter,
        schema: {
          summary: 'Marcar como pagas as parcelas vencidas até hoje',
          tags: ['Fixed Expenses'],
          params: fixedExpenseIdParams,
          response: {
            200: z.object({ updated: z.number() }),
            404: messageResponse,
            500: messageResponse,
          },
        },
      },
      (req, reply) =>
        controllers.payOverdueInstallments.handle(req.params.id, req.user.id, reply, req.log),
    )

    app.post(
      '/api/fixed-expenses/:id/end',
      {
        preHandler: [authMiddleware],
        schemaErrorFormatter,
        schema: {
          summary: 'Encerrar despesa recorrente (remove meses futuros não pagos)',
          tags: ['Fixed Expenses'],
          params: fixedExpenseIdParams,
          body: endRecurringDto,
          response: {
            200: messageResponse,
            400: messageResponse,
            404: messageResponse,
            500: messageResponse,
          },
        },
      },
      (req, reply) =>
        controllers.endRecurringFixedExpense.handle(
          req.params.id,
          req.body,
          req.user.id,
          reply,
          req.log,
        ),
    )
  }
