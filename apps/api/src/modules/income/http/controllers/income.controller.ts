import type { FastifyBaseLogger, FastifyReply } from 'fastify'

import type { GetIncomeUseCase } from '@/modules/income/application/use-cases/get-income/get-income.use-case'
import type { GetProjectionUseCase } from '@/modules/income/application/use-cases/get-projection/get-projection.use-case'
import type { GetVacationEstimateUseCase } from '@/modules/income/application/use-cases/get-vacation-estimate/get-vacation-estimate.use-case'
import type { ManageIncomeRecordsUseCase } from '@/modules/income/application/use-cases/manage-income-records/manage-income-records.use-case'
import type { UpdateIncomeSettingsUseCase } from '@/modules/income/application/use-cases/update-income-settings/update-income-settings.use-case'
import {
  IncomeMemberNotFoundError,
  IncomeRecordNotFoundError,
} from '@/modules/income/domain/errors/income.errors'

type Ctx = { reply: FastifyReply; log: FastifyBaseLogger }

/**
 * Thin HTTP adapter for the income module: runs the use case, maps domain errors to 400/404 and
 * logs anything unexpected as 500 with a PT-BR message.
 */
export class IncomeController {
  constructor(
    readonly useCases: {
      getIncome: GetIncomeUseCase
      updateSettings: UpdateIncomeSettingsUseCase
      records: ManageIncomeRecordsUseCase
      getProjection: GetProjectionUseCase
      getVacationEstimate: GetVacationEstimateUseCase
    },
  ) {}

  async run<T>(
    { reply, log }: Ctx,
    action: () => Promise<T>,
    { status = 200, fallback }: { status?: number; fallback: string },
  ) {
    try {
      const result = await action()
      return reply.status(status).send(result ?? { message: 'Salvo com sucesso' })
    } catch (err) {
      if (err instanceof IncomeRecordNotFoundError) {
        return reply.status(404).send({ message: err.message })
      }
      if (err instanceof IncomeMemberNotFoundError) {
        return reply.status(400).send({ message: err.message })
      }
      log.error(err)
      return reply.status(500).send({ message: fallback })
    }
  }
}
