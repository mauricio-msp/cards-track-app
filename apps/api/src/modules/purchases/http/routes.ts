import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod'
import { z } from 'zod'

import { authMiddleware } from '@/middleware/auth'
import type { AnticipatePurchaseController } from '@/modules/purchases/http/controllers/anticipate-purchase.controller'
import type { CreatePurchaseController } from '@/modules/purchases/http/controllers/create-purchase.controller'
import type { DeletePurchaseMemberController } from '@/modules/purchases/http/controllers/delete-purchase-member.controller'
import type { DeletePurchaseController } from '@/modules/purchases/http/controllers/delete-purchase.controller'
import type { GetPurchaseEditContextController } from '@/modules/purchases/http/controllers/get-purchase-edit-context.controller'
import type { RevertAnticipationController } from '@/modules/purchases/http/controllers/revert-anticipation.controller'
import type { UpdatePurchaseController } from '@/modules/purchases/http/controllers/update-purchase.controller'
import {
  anticipatePurchaseDto,
  createPurchaseDto,
  purchaseCreateResultSchema,
  purchaseEditContextSchema,
  updatePurchaseDto,
  updatePurchaseResultSchema,
} from '@/modules/purchases/http/dto/purchases.dto'

type Controllers = {
  createPurchase: CreatePurchaseController
  deletePurchase: DeletePurchaseController
  deletePurchaseMember: DeletePurchaseMemberController
  anticipatePurchase: AnticipatePurchaseController
  revertAnticipation: RevertAnticipationController
  getPurchaseEditContext: GetPurchaseEditContextController
  updatePurchase: UpdatePurchaseController
}

const pmIdParam = z.object({ pmId: z.string().uuid() })

export const purchasesRoutes =
  (controllers: Controllers): FastifyPluginAsyncZod =>
  async app => {
    app.post(
      '/api/purchases',
      {
        preHandler: [authMiddleware],
        schema: {
          summary: 'Registrar nova compra com parcelas por membro',
          tags: ['Purchases'],
          body: createPurchaseDto,
          response: {
            201: z.object({ purchase: purchaseCreateResultSchema, message: z.string() }),
            400: z.object({ message: z.string() }),
          },
        },
      },
      (req, reply) => controllers.createPurchase.handle(req.body, req.user.id, reply, req.log),
    )

    app.get(
      '/api/purchases/:pmId/edit-context',
      {
        preHandler: [authMiddleware],
        schema: {
          summary: 'Dados de uma compra para edição e bloqueio de campos financeiros',
          tags: ['Purchases'],
          params: pmIdParam,
          response: {
            200: purchaseEditContextSchema,
            404: z.object({ message: z.string() }),
            500: z.object({ message: z.string() }),
          },
        },
      },
      (req, reply) =>
        controllers.getPurchaseEditContext.handle(req.params.pmId, req.user.id, reply, req.log),
    )

    app.delete(
      '/api/purchases/:pmId',
      {
        preHandler: [authMiddleware],
        schema: {
          summary: 'Excluir compra inteira (todos os membros)',
          tags: ['Purchases'],
          params: pmIdParam,
          response: {
            200: z.object({ message: z.string() }),
            404: z.object({ message: z.string() }),
            409: z.object({ message: z.string() }),
            500: z.object({ message: z.string() }),
          },
        },
      },
      (req, reply) =>
        controllers.deletePurchase.handle(req.params.pmId, req.user.id, reply, req.log),
    )

    app.delete(
      '/api/purchases/:pmId/members/:memberId',
      {
        preHandler: [authMiddleware],
        schema: {
          summary: 'Remover membro específico de uma compra compartilhada',
          tags: ['Purchases'],
          params: z.object({ pmId: z.string().uuid(), memberId: z.string().uuid() }),
          response: {
            200: z.object({ message: z.string() }),
            404: z.object({ message: z.string() }),
            409: z.object({ message: z.string() }),
            500: z.object({ message: z.string() }),
          },
        },
      },
      (req, reply) =>
        controllers.deletePurchaseMember.handle(
          req.params.pmId,
          req.params.memberId,
          req.user.id,
          reply,
          req.log,
        ),
    )

    app.patch(
      '/api/purchases/:pmId',
      {
        preHandler: [authMiddleware],
        schema: {
          summary: 'Editar despesa (texto sempre; valores só com a fatura em aberto)',
          tags: ['Purchases'],
          params: pmIdParam,
          body: updatePurchaseDto,
          response: {
            200: updatePurchaseResultSchema,
            400: z.object({ message: z.string() }),
            404: z.object({ message: z.string() }),
            409: z.object({ message: z.string() }),
            500: z.object({ message: z.string() }),
          },
        },
        // Surface the DTO's PT-BR message as-is (default prefixes "body/<field> ").
        schemaErrorFormatter: errors => new Error(errors[0]?.message ?? 'Dados inválidos'),
      },
      (req, reply) =>
        controllers.updatePurchase.handle(req.params.pmId, req.body, req.user.id, reply, req.log),
    )

    app.patch(
      '/api/purchases/:pmId/anticipate',
      {
        preHandler: [authMiddleware],
        schema: {
          summary: 'Antecipar parcelas futuras para a fatura atual',
          tags: ['Purchases'],
          params: pmIdParam,
          body: anticipatePurchaseDto,
          response: {
            200: z.object({
              message: z.string(),
              anticipatedAmount: z.number(),
              installmentsAnticipated: z.number(),
              fullAmount: z.number(),
              discount: z.number(),
            }),
            400: z.object({ message: z.string() }),
            404: z.object({ message: z.string() }),
            500: z.object({ message: z.string() }),
          },
        },
        // Surface the DTO's PT-BR message as-is (default prefixes "body/<field> ").
        schemaErrorFormatter: errors => new Error(errors[0]?.message ?? 'Dados inválidos'),
      },
      (req, reply) =>
        controllers.anticipatePurchase.handle(
          req.params.pmId,
          req.body,
          req.user.id,
          reply,
          req.log,
        ),
    )

    app.delete(
      '/api/purchases/:pmId/anticipate',
      {
        preHandler: [authMiddleware],
        schema: {
          summary: 'Desfazer antecipação: devolver parcelas às faturas originais',
          tags: ['Purchases'],
          params: pmIdParam,
          response: {
            200: z.object({
              message: z.string(),
              installmentsReverted: z.number(),
              revertedAmount: z.number(),
            }),
            400: z.object({ message: z.string() }),
            404: z.object({ message: z.string() }),
            500: z.object({ message: z.string() }),
          },
        },
      },
      (req, reply) =>
        controllers.revertAnticipation.handle(req.params.pmId, req.user.id, reply, req.log),
    )
  }
