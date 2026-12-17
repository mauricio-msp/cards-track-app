import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod'
import { z } from 'zod'

import { authMiddleware } from '@/middleware/auth'
import type { CloseInvoiceController } from '@/modules/invoices/http/controllers/close-invoice.controller'
import type { GetClosePreviewController } from '@/modules/invoices/http/controllers/get-close-preview.controller'
import type { GetInvoiceController } from '@/modules/invoices/http/controllers/get-invoice.controller'
import type {
  CreateInvoicePaymentController,
  DeleteInvoicePaymentController,
  UpdateInvoicePaymentController,
} from '@/modules/invoices/http/controllers/invoice-payments.controller'
import type { ReopenInvoiceController } from '@/modules/invoices/http/controllers/reopen-invoice.controller'
import {
  closeInvoiceResultSchema,
  closePreviewSchema,
  createInvoicePaymentDto,
  invoicePaymentSchema,
  invoicePeriodQueryDto,
  invoiceSchema,
  reopenInvoiceDto,
  reopenInvoiceResultSchema,
  updateInvoicePaymentDto,
} from '@/modules/invoices/http/dto/invoices.dto'

type Controllers = {
  getInvoice: GetInvoiceController
  getClosePreview: GetClosePreviewController
  closeInvoice: CloseInvoiceController
  reopenInvoice: ReopenInvoiceController
  createPayment: CreateInvoicePaymentController
  updatePayment: UpdateInvoicePaymentController
  deletePayment: DeleteInvoicePaymentController
}

const params = z.object({ cardId: z.string().uuid() })
const message = z.object({ message: z.string() })
const paymentParams = params.extend({ paymentId: z.string().uuid() })

export const invoicesRoutes =
  (controllers: Controllers): FastifyPluginAsyncZod =>
  async app => {
    app.get(
      '/api/cards/:cardId/invoice',
      {
        preHandler: [authMiddleware],
        schema: {
          summary: 'Obter fatura do cartão (status, datas, totais e ações disponíveis)',
          tags: ['Invoices'],
          params,
          querystring: invoicePeriodQueryDto,
          response: { 200: z.object({ invoice: invoiceSchema }), 404: message, 500: message },
        },
      },
      (req, reply) =>
        controllers.getInvoice.handle(req.params.cardId, req.user.id, req.query, reply, req.log),
    )

    app.get(
      '/api/cards/:cardId/invoice/close-preview',
      {
        preHandler: [authMiddleware],
        schema: {
          summary: 'Simular o fechamento manual da fatura aberta hoje',
          tags: ['Invoices'],
          params,
          response: { 200: closePreviewSchema, 404: message, 500: message },
        },
      },
      (req, reply) =>
        controllers.getClosePreview.handle(req.params.cardId, req.user.id, reply, req.log),
    )

    app.post(
      '/api/cards/:cardId/invoice/close',
      {
        preHandler: [authMiddleware],
        schema: {
          summary: 'Fechar manualmente a fatura aberta',
          description:
            'Fecha a fatura aberta hoje; compras datadas até o fechamento previsto passam para a fatura seguinte.',
          tags: ['Invoices'],
          params,
          response: { 200: closeInvoiceResultSchema, 404: message, 409: message, 500: message },
        },
      },
      (req, reply) =>
        controllers.closeInvoice.handle(req.params.cardId, req.user.id, reply, req.log),
    )

    app.post(
      '/api/cards/:cardId/invoice/reopen',
      {
        preHandler: [authMiddleware],
        schema: {
          summary: 'Reabrir uma fatura fechada manualmente',
          description: 'Desfaz o fechamento manual; as compras movidas voltam para a fatura.',
          tags: ['Invoices'],
          params,
          body: reopenInvoiceDto,
          response: { 200: reopenInvoiceResultSchema, 404: message, 409: message, 500: message },
        },
      },
      (req, reply) =>
        controllers.reopenInvoice.handle(req.params.cardId, req.user.id, req.body, reply, req.log),
    )

    app.post(
      '/api/cards/:cardId/invoice/payments',
      {
        preHandler: [authMiddleware],
        schema: {
          summary: 'Registrar pagamento parcial na fatura aberta',
          description:
            'Abate o total da fatura aberta e libera limite. Não altera o rateio entre membros.',
          tags: ['Invoices'],
          params,
          body: createInvoicePaymentDto,
          response: {
            201: z.object({ payment: invoicePaymentSchema }),
            400: message,
            404: message,
            500: message,
          },
        },
      },
      (req, reply) =>
        controllers.createPayment.handle(req.params.cardId, req.user.id, req.body, reply, req.log),
    )

    app.patch(
      '/api/cards/:cardId/invoice/payments/:paymentId',
      {
        preHandler: [authMiddleware],
        schema: {
          summary: 'Editar pagamento parcial (somente com a fatura aberta)',
          tags: ['Invoices'],
          params: paymentParams,
          body: updateInvoicePaymentDto,
          response: {
            200: z.object({ payment: invoicePaymentSchema }),
            400: message,
            404: message,
            409: message,
            500: message,
          },
        },
      },
      (req, reply) =>
        controllers.updatePayment.handle(
          req.params.cardId,
          req.user.id,
          req.params.paymentId,
          req.body,
          reply,
          req.log,
        ),
    )

    app.delete(
      '/api/cards/:cardId/invoice/payments/:paymentId',
      {
        preHandler: [authMiddleware],
        schema: {
          summary: 'Excluir pagamento parcial (somente com a fatura aberta)',
          tags: ['Invoices'],
          params: paymentParams,
          response: { 200: message, 404: message, 409: message, 500: message },
        },
      },
      (req, reply) =>
        controllers.deletePayment.handle(
          req.params.cardId,
          req.user.id,
          req.params.paymentId,
          reply,
          req.log,
        ),
    )
  }
