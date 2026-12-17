import type { FastifyBaseLogger, FastifyReply } from 'fastify'

import type { CreateInvoicePaymentUseCase } from '@/modules/invoices/application/use-cases/create-invoice-payment/create-invoice-payment.use-case'
import type { DeleteInvoicePaymentUseCase } from '@/modules/invoices/application/use-cases/delete-invoice-payment/delete-invoice-payment.use-case'
import type { UpdateInvoicePaymentUseCase } from '@/modules/invoices/application/use-cases/update-invoice-payment/update-invoice-payment.use-case'
import { handleInvoiceError } from '@/modules/invoices/http/controllers/handle-invoice-error'
import type {
  CreateInvoicePaymentInput,
  UpdateInvoicePaymentInput,
} from '@/modules/invoices/http/dto/invoices.dto'

export class CreateInvoicePaymentController {
  constructor(private readonly useCase: CreateInvoicePaymentUseCase) {}

  async handle(
    cardId: string,
    userId: string,
    body: CreateInvoicePaymentInput,
    reply: FastifyReply,
    log: FastifyBaseLogger,
  ) {
    try {
      const payment = await this.useCase.execute(cardId, userId, body)
      log.info({ cardId, paymentId: payment.id, amount: payment.amount }, 'invoice payment created')
      return reply.status(201).send({ payment })
    } catch (err) {
      return handleInvoiceError(err, reply, log, 'Falha ao registrar o pagamento')
    }
  }
}

export class UpdateInvoicePaymentController {
  constructor(private readonly useCase: UpdateInvoicePaymentUseCase) {}

  async handle(
    cardId: string,
    userId: string,
    paymentId: string,
    body: UpdateInvoicePaymentInput,
    reply: FastifyReply,
    log: FastifyBaseLogger,
  ) {
    try {
      const payment = await this.useCase.execute(cardId, userId, paymentId, body)
      log.info({ cardId, paymentId, amount: payment.amount }, 'invoice payment updated')
      return reply.send({ payment })
    } catch (err) {
      return handleInvoiceError(err, reply, log, 'Falha ao atualizar o pagamento')
    }
  }
}

export class DeleteInvoicePaymentController {
  constructor(private readonly useCase: DeleteInvoicePaymentUseCase) {}

  async handle(
    cardId: string,
    userId: string,
    paymentId: string,
    reply: FastifyReply,
    log: FastifyBaseLogger,
  ) {
    try {
      await this.useCase.execute(cardId, userId, paymentId)
      log.info({ cardId, paymentId }, 'invoice payment deleted')
      return reply.send({ message: 'Pagamento excluído' })
    } catch (err) {
      return handleInvoiceError(err, reply, log, 'Falha ao excluir o pagamento')
    }
  }
}
