import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod'
import { z } from 'zod'

import { authMiddleware } from '@/middleware/auth'
import type { IncomeController } from '@/modules/income/http/controllers/income.controller'
import {
  createDeductionDto,
  createExtraIncomeDto,
  idParams,
  incomeResponse,
  projectionQueryDto,
  projectionResponse,
  updateDeductionDto,
  updateExtraIncomeDto,
  updateIncomeSettingsDto,
  upsertSalaryDto,
  vacationEstimateQueryDto,
  vacationEstimateResponse,
} from '@/modules/income/http/dto/income.dto'

const message = z.object({ message: z.string() })
const created = z.object({ id: z.string() })
const errors = { 400: message, 404: message, 500: message }

const base = {
  preHandler: [authMiddleware],
  // Surface the DTO's PT-BR message as-is (default prefixes "body/<field> ").
  schemaErrorFormatter: (errs: { message?: string }[]) =>
    new Error(errs[0]?.message ?? 'Dados inválidos'),
}
const tags = ['Income']

export const incomeRoutes =
  (controller: IncomeController): FastifyPluginAsyncZod =>
  async app => {
    app.get(
      '/api/income',
      {
        ...base,
        schema: {
          summary: 'Renda: salários, descontos, extras e meu membro',
          tags,
          response: { 200: incomeResponse, ...errors },
        },
      },
      (req, reply) =>
        controller.run(
          { reply, log: req.log },
          () => controller.useCases.getIncome.execute(req.user.id),
          {
            fallback: 'Falha ao carregar renda',
          },
        ),
    )

    app.put(
      '/api/income/settings',
      {
        ...base,
        schema: {
          summary:
            'Atualizar configurações de renda (membro, impostos, saldos em conta e da reserva)',
          tags,
          body: updateIncomeSettingsDto,
          response: { 200: message, ...errors },
        },
      },
      (req, reply) =>
        controller.run(
          { reply, log: req.log },
          () => controller.useCases.updateSettings.execute(req.user.id, req.body),
          { fallback: 'Falha ao salvar configuração' },
        ),
    )

    app.put(
      '/api/income/salaries',
      {
        ...base,
        schema: {
          summary: 'Cadastrar/atualizar salário bruto a partir de um mês',
          tags,
          body: upsertSalaryDto,
          response: { 200: created, ...errors },
        },
      },
      (req, reply) =>
        controller.run(
          { reply, log: req.log },
          () => controller.useCases.records.upsertSalary(req.user.id, req.body),
          { fallback: 'Falha ao salvar salário' },
        ),
    )

    app.delete(
      '/api/income/salaries/:id',
      {
        ...base,
        schema: {
          summary: 'Excluir versão de salário',
          tags,
          params: idParams,
          response: { 200: message, ...errors },
        },
      },
      (req, reply) =>
        controller.run(
          { reply, log: req.log },
          () => controller.useCases.records.deleteSalary(req.params.id, req.user.id),
          { fallback: 'Falha ao excluir salário' },
        ),
    )

    app.post(
      '/api/income/deductions',
      {
        ...base,
        schema: {
          summary: 'Criar desconto fixo',
          tags,
          body: createDeductionDto,
          response: { 201: created, ...errors },
        },
      },
      (req, reply) =>
        controller.run(
          { reply, log: req.log },
          () => controller.useCases.records.createDeduction(req.user.id, req.body),
          { status: 201, fallback: 'Falha ao criar desconto' },
        ),
    )

    app.patch(
      '/api/income/deductions/:id',
      {
        ...base,
        schema: {
          summary: 'Atualizar desconto fixo',
          tags,
          params: idParams,
          body: updateDeductionDto,
          response: { 200: message, ...errors },
        },
      },
      (req, reply) =>
        controller.run(
          { reply, log: req.log },
          () => controller.useCases.records.updateDeduction(req.params.id, req.user.id, req.body),
          { fallback: 'Falha ao atualizar desconto' },
        ),
    )

    app.delete(
      '/api/income/deductions/:id',
      {
        ...base,
        schema: {
          summary: 'Excluir desconto fixo',
          tags,
          params: idParams,
          response: { 200: message, ...errors },
        },
      },
      (req, reply) =>
        controller.run(
          { reply, log: req.log },
          () => controller.useCases.records.deleteDeduction(req.params.id, req.user.id),
          { fallback: 'Falha ao excluir desconto' },
        ),
    )

    app.post(
      '/api/income/extras',
      {
        ...base,
        schema: {
          summary: 'Lançar renda extra (férias, 13º, saque-aniversário, outro)',
          tags,
          body: createExtraIncomeDto,
          response: { 201: z.object({ ids: z.array(z.string()) }), ...errors },
        },
      },
      (req, reply) =>
        controller.run(
          { reply, log: req.log },
          () => controller.useCases.records.createExtras(req.user.id, req.body),
          { status: 201, fallback: 'Falha ao lançar renda extra' },
        ),
    )

    app.patch(
      '/api/income/extras/:id',
      {
        ...base,
        schema: {
          summary: 'Atualizar renda extra',
          tags,
          params: idParams,
          body: updateExtraIncomeDto,
          response: { 200: message, ...errors },
        },
      },
      (req, reply) =>
        controller.run(
          { reply, log: req.log },
          () => controller.useCases.records.updateExtra(req.params.id, req.user.id, req.body),
          { fallback: 'Falha ao atualizar renda extra' },
        ),
    )

    app.delete(
      '/api/income/extras/:id',
      {
        ...base,
        schema: {
          summary: 'Excluir renda extra',
          tags,
          params: idParams,
          response: { 200: message, ...errors },
        },
      },
      (req, reply) =>
        controller.run(
          { reply, log: req.log },
          () => controller.useCases.records.deleteExtra(req.params.id, req.user.id),
          { fallback: 'Falha ao excluir renda extra' },
        ),
    )

    app.get(
      '/api/income/projection',
      {
        ...base,
        schema: {
          summary: 'Projeção de 12 meses: renda x despesas (month 0-based)',
          tags,
          querystring: projectionQueryDto,
          response: { 200: projectionResponse, ...errors },
        },
      },
      (req, reply) =>
        controller.run(
          { reply, log: req.log },
          () => controller.useCases.getProjection.execute(req.user.id, req.query),
          { fallback: 'Falha ao calcular projeção' },
        ),
    )

    app.get(
      '/api/income/vacation-estimate',
      {
        ...base,
        schema: {
          summary: 'Estimar recibo de férias (dias + 1/3, INSS e IRRF) e mês de pagamento',
          tags,
          querystring: vacationEstimateQueryDto,
          response: { 200: vacationEstimateResponse, ...errors },
        },
      },
      (req, reply) =>
        controller.run(
          { reply, log: req.log },
          () => controller.useCases.getVacationEstimate.execute(req.user.id, req.query),
          { fallback: 'Falha ao estimar férias' },
        ),
    )
  }
