import type { FastifyBaseLogger, FastifyReply } from 'fastify'

import type { UpdatePurchaseUseCase } from '@/modules/purchases/application/use-cases/update-purchase/update-purchase.use-case'
import {
  InsufficientCardLimitError,
  InvalidPurchaseEditError,
  PurchaseFinancialEditLockedError,
  PurchaseNotFoundError,
  PurchaseTargetInvoiceClosedError,
} from '@/modules/purchases/domain/errors/purchases.errors'
import { InvalidInstallmentRangeError } from '@/modules/purchases/domain/purchase-plan'
import type { UpdatePurchaseBody } from '@/modules/purchases/http/dto/purchases.dto'

export class UpdatePurchaseController {
  constructor(private readonly useCase: UpdatePurchaseUseCase) {}

  async handle(
    pmId: string,
    body: UpdatePurchaseBody,
    userId: string,
    reply: FastifyReply,
    log: FastifyBaseLogger,
  ) {
    try {
      const result = await this.useCase.execute(pmId, userId, body)
      log.info(result, 'purchase updated')
      return reply.send({ ...result, message: 'Despesa atualizada com sucesso!' })
    } catch (err) {
      if (err instanceof PurchaseNotFoundError) {
        return reply.status(404).send({ message: err.message })
      }
      if (
        err instanceof PurchaseFinancialEditLockedError ||
        err instanceof PurchaseTargetInvoiceClosedError
      ) {
        log.warn({ pmId, reason: err.name }, 'purchase edit blocked')
        return reply.status(409).send({ message: err.message })
      }
      if (
        err instanceof InvalidPurchaseEditError ||
        err instanceof InvalidInstallmentRangeError ||
        err instanceof InsufficientCardLimitError
      ) {
        return reply.status(400).send({ message: err.message })
      }
      log.error(err)
      return reply.status(500).send({ message: 'Erro ao atualizar a despesa' })
    }
  }
}
