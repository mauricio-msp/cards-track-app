import type { FastifyBaseLogger, FastifyReply } from 'fastify'

import type { GetClosePreviewUseCase } from '@/modules/invoices/application/use-cases/get-close-preview/get-close-preview.use-case'
import { handleInvoiceError } from '@/modules/invoices/http/controllers/handle-invoice-error'

export class GetClosePreviewController {
  constructor(private readonly useCase: GetClosePreviewUseCase) {}

  async handle(cardId: string, userId: string, reply: FastifyReply, log: FastifyBaseLogger) {
    try {
      return reply.send(await this.useCase.execute(cardId, userId))
    } catch (err) {
      return handleInvoiceError(err, reply, log, 'Falha ao simular o fechamento da fatura')
    }
  }
}
