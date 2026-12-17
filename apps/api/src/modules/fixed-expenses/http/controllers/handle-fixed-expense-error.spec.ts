import type { FastifyBaseLogger, FastifyReply } from 'fastify'
import { describe, expect, it, vi } from 'vitest'

import {
  FixedExpenseDueDateChangeNotAllowedError,
  FixedExpenseKindChangeNotAllowedError,
  FixedExpenseMemberNotFoundError,
  FixedExpenseNotFoundError,
} from '@/modules/fixed-expenses/domain/errors/fixed-expenses.errors'
import { handleFixedExpenseError } from '@/modules/fixed-expenses/http/controllers/handle-fixed-expense-error'

function makeReply() {
  const reply = { status: vi.fn(), send: vi.fn() }
  reply.status.mockReturnValue(reply)
  reply.send.mockReturnValue(reply)
  return reply
}

const log = { error: vi.fn() } as unknown as FastifyBaseLogger

describe('handleFixedExpenseError', () => {
  it.each([
    [new FixedExpenseNotFoundError(), 404],
    [new FixedExpenseMemberNotFoundError(), 400],
    [new FixedExpenseKindChangeNotAllowedError(), 422],
    [new FixedExpenseDueDateChangeNotAllowedError(), 422],
  ])('maps %s to %i with its PT-BR message', (err, status) => {
    const reply = makeReply()
    handleFixedExpenseError(err, reply as unknown as FastifyReply, log, 'fallback')

    expect(reply.status).toHaveBeenCalledWith(status)
    expect(reply.send).toHaveBeenCalledWith({ message: err.message })
  })

  it('logs unknown errors and answers 500 with the fallback message', () => {
    const reply = makeReply()
    handleFixedExpenseError(new Error('boom'), reply as unknown as FastifyReply, log, 'Falha')

    expect(log.error).toHaveBeenCalled()
    expect(reply.status).toHaveBeenCalledWith(500)
    expect(reply.send).toHaveBeenCalledWith({ message: 'Falha' })
  })
})
