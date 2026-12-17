import type { FastifyBaseLogger, FastifyReply } from 'fastify'

import {
  FixedExpenseDueDateChangeNotAllowedError,
  FixedExpenseInstallmentNotFoundError,
  FixedExpenseKindChangeNotAllowedError,
  FixedExpenseMemberNotFoundError,
  FixedExpenseNotFoundError,
  FixedExpenseNotRecurringError,
} from '@/modules/fixed-expenses/domain/errors/fixed-expenses.errors'

/** Maps domain errors to HTTP; anything else is logged and answered with a generic 500. */
export function handleFixedExpenseError(
  err: unknown,
  reply: FastifyReply,
  log: FastifyBaseLogger,
  fallbackMessage: string,
) {
  if (
    err instanceof FixedExpenseNotFoundError ||
    err instanceof FixedExpenseInstallmentNotFoundError
  ) {
    return reply.status(404).send({ message: err.message })
  }
  if (
    err instanceof FixedExpenseMemberNotFoundError ||
    err instanceof FixedExpenseNotRecurringError
  ) {
    return reply.status(400).send({ message: err.message })
  }
  if (
    err instanceof FixedExpenseKindChangeNotAllowedError ||
    err instanceof FixedExpenseDueDateChangeNotAllowedError
  ) {
    return reply.status(422).send({ message: err.message })
  }
  log.error(err)
  return reply.status(500).send({ message: fallbackMessage })
}
