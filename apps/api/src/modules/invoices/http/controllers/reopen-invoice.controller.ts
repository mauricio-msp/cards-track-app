import type { FastifyBaseLogger, FastifyReply } from 'fastify'

import type { ReopenInvoiceUseCase } from '@/modules/invoices/application/use-cases/reopen-invoice/reopen-invoice.use-case'
import { handleInvoiceError } from '@/modules/invoices/http/controllers/handle-invoice-error'
import type { ReopenInvoiceInput } from '@/modules/invoices/http/dto/invoices.dto'

export class ReopenInvoiceController {
  constructor(private readonly useCase: ReopenInvoiceUseCase) {}

  async handle(
    cardId: string,
    userId: string,
    body: ReopenInvoiceInput,
    reply: FastifyReply,
    log: FastifyBaseLogger,
  ) {
    try {
      const result = await this.useCase.execute(cardId, userId, body)
      log.info({ cardId, ...result }, 'invoice manually reopened')
      return reply.send(result)
    } catch (err) {
      return handleInvoiceError(err, reply, log, 'Falha ao reabrir a fatura')
    }
  }
}
