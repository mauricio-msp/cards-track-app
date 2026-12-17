import type { FastifyBaseLogger, FastifyReply } from 'fastify'

import type { GetInvoiceUseCase } from '@/modules/invoices/application/use-cases/get-invoice/get-invoice.use-case'
import { handleInvoiceError } from '@/modules/invoices/http/controllers/handle-invoice-error'
import type { InvoicePeriodQuery } from '@/modules/invoices/http/dto/invoices.dto'

export class GetInvoiceController {
  constructor(private readonly useCase: GetInvoiceUseCase) {}

  async handle(
    cardId: string,
    userId: string,
    query: InvoicePeriodQuery,
    reply: FastifyReply,
    log: FastifyBaseLogger,
  ) {
    try {
      const invoice = await this.useCase.execute(cardId, userId, query.month, query.year)
      return reply.send({ invoice })
    } catch (err) {
      return handleInvoiceError(err, reply, log, 'Falha ao buscar a fatura')
    }
  }
}
