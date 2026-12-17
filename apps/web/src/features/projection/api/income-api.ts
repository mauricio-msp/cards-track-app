import type { ExtraIncomeKind } from '@/features/projection/api/schemas'
import {
  IncomeSchema,
  ProjectionSchema,
  VacationEstimateSchema,
} from '@/features/projection/api/schemas'
import { apiRequest, apiUrl } from '@/lib/api-client'

const json = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
})

export async function getIncome() {
  return IncomeSchema.parse(await apiRequest('/api/income'))
}

/** month is 0-based; omitted → the api starts at the current month */
export async function getProjection({ month, year }: { month?: number; year?: number }) {
  const url = apiUrl('/api/income/projection')
  if (month !== undefined) url.searchParams.set('month', String(month))
  if (year !== undefined) url.searchParams.set('year', String(year))
  return ProjectionSchema.parse(await apiRequest(url))
}

export type IncomeSettingsPatch = {
  memberId?: string
  calculateTaxes?: boolean
  dependents?: number
  salaryPayDay?: number | null
  /** null stops tracking the reserve (no limit) */
  emergencyReserve?: number | null
  /** On salary day, what is left in the account goes to the reserve */
  saveSurplus?: boolean
  /** Hundredths of a percent (1490 = 14,90% a year); null = no yield */
  cdiAnnualRate?: number | null
  /** Hundredths of a percent (10000 = 100% of the CDI) */
  cdiPercentage?: number | null
}

export async function updateIncomeSettings(patch: IncomeSettingsPatch) {
  await apiRequest('/api/income/settings', json('PUT', patch))
}

export type UpsertSalaryRequest = {
  grossAmount: number
  effectiveMonth: number
  effectiveYear: number
}

export async function upsertSalary(data: UpsertSalaryRequest) {
  await apiRequest('/api/income/salaries', json('PUT', data))
}

export async function deleteSalary(id: string) {
  await apiRequest(`/api/income/salaries/${id}`, { method: 'DELETE' })
}

export async function createDeduction(data: { name: string; amount: number }) {
  await apiRequest('/api/income/deductions', json('POST', data))
}

export async function deleteDeduction(id: string) {
  await apiRequest(`/api/income/deductions/${id}`, { method: 'DELETE' })
}

/** month/year for regular extras; vacation sends the period and the api derives the payment month */
export type ExtraIncomeEntryRequest = {
  month?: number
  year?: number
  amount: number
  receivedDay?: number | null
  startDate?: string | null
  endDate?: string | null
}

export type ExtraIncomeRequest = {
  kind: ExtraIncomeKind
  description?: string | null
} & ExtraIncomeEntryRequest

/** All entries are saved atomically by the api (the 13º is two: Nov and Dec). */
export async function createExtraIncomes(data: {
  kind: ExtraIncomeKind
  description?: string | null
  entries: ExtraIncomeEntryRequest[]
}) {
  await apiRequest('/api/income/extras', json('POST', data))
}

export async function updateExtraIncome({
  id,
  ...data
}: Partial<ExtraIncomeRequest> & { id: string }) {
  await apiRequest(`/api/income/extras/${id}`, json('PATCH', data))
}

export async function deleteExtraIncome(id: string) {
  await apiRequest(`/api/income/extras/${id}`, { method: 'DELETE' })
}

export async function getVacationEstimate(period: { startDate: string; endDate: string }) {
  const url = apiUrl('/api/income/vacation-estimate')
  url.searchParams.set('startDate', period.startDate)
  url.searchParams.set('endDate', period.endDate)
  return VacationEstimateSchema.parse(await apiRequest(url))
}
