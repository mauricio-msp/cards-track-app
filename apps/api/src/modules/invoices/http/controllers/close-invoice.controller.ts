import type { FastifyBaseLogger, FastifyReply } from 'fastify'

import type { CloseInvoiceUseCase } from '@/modules/invoices/application/use-cases/close-invoice/close-invoice.use-case'
import { handleInvoiceError } from '@/modules/invoices/http/controllers/handle-invoice-error'

export class CloseInvoiceController {
  constructor(private readonly useCase: CloseInvoiceUseCase) {}

  async handle(cardId: string, userId: string, reply: FastifyReply, log: FastifyBaseLogger) {
    try {
      const result = await this.useCase.execute(cardId, userId)
      log.info({ cardId, ...result }, 'invoice manually closed')
      return reply.send(result)
    } catch (err) {
      return handleInvoiceError(err, reply, log, 'Falha ao fechar a fatura')
    }
  }
}
