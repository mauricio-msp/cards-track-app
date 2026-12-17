import { apiRequest } from '@/lib/api-client'

const jsonHeaders = { 'Content-Type': 'application/json' }

export type CreateFixedExpenseRequest = {
  memberId: string
  name: string
  kind: 'installment' | 'recurring'
  variableAmount?: boolean // recurring only: amount changes every month (estimated until confirmed)
  dueDay: number
  firstDueDate: string // YYYY-MM-DD
  installmentsCount?: number // installment only
  paidInstallments?: number // installment only: already paid before registering
  amount: number // cents
}

export async function createFixedExpense(data: CreateFixedExpenseRequest) {
  return apiRequest<{ fixedExpense: { id: string } }>('/api/fixed-expenses', {
    method: 'POST',
    headers: jsonHeaders,
    body: JSON.stringify(data),
  })
}

export type UpdateFixedExpenseRequest = {
  id: string
  name?: string
  memberId?: string
  variableAmount?: boolean // recurring only: switch between fixed and variable amount
}

export async function updateFixedExpense({ id, ...body }: UpdateFixedExpenseRequest) {
  await apiRequest(`/api/fixed-expenses/${id}`, {
    method: 'PATCH',
    headers: jsonHeaders,
    body: JSON.stringify(body),
  })
}

export async function deleteFixedExpense(id: string) {
  await apiRequest(`/api/fixed-expenses/${id}`, { method: 'DELETE' })
}

export type UpdateFixedExpenseInstallmentRequest = {
  id: string
  number: number
  amount?: number
  paid?: boolean
  dueDate?: string // YYYY-MM-DD, variable bills only
}

export async function updateFixedExpenseInstallment({
  id,
  number,
  ...body
}: UpdateFixedExpenseInstallmentRequest) {
  await apiRequest(`/api/fixed-expenses/${id}/installments/${number}`, {
    method: 'PATCH',
    headers: jsonHeaders,
    body: JSON.stringify(body),
  })
}

export async function payOverdueFixedExpenseInstallments(id: string) {
  return apiRequest<{ updated: number }>(`/api/fixed-expenses/${id}/pay-overdue`, {
    method: 'POST',
  })
}

/** Stops a recurring expense: keeps months due until lastDueDate, removes later unpaid ones. */
export async function endRecurringFixedExpense({
  id,
  lastDueDate,
}: {
  id: string
  lastDueDate: string
}) {
  await apiRequest(`/api/fixed-expenses/${id}/end`, {
    method: 'POST',
    headers: jsonHeaders,
    body: JSON.stringify({ lastDueDate }),
  })
}
