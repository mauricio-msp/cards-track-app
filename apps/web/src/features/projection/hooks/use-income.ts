import {
  keepPreviousData,
  queryOptions,
  useMutation,
  usePrefetchQuery,
  useQuery,
  useQueryClient,
  useSuspenseQuery,
} from '@tanstack/react-query'
import { parseAsInteger, parseAsStringLiteral, useQueryStates } from 'nuqs'
import { toast } from 'sonner'

import {
  createDeduction,
  createExtraIncomes,
  deleteDeduction,
  deleteExtraIncome,
  deleteSalary,
  getIncome,
  getProjection,
  getVacationEstimate,
  updateExtraIncome,
  updateIncomeSettings,
  upsertSalary,
} from '@/features/projection/api/income-api'
import { SCENARIOS, type Scenario } from '@/features/projection/lib/scenario'

export const incomeKeys = {
  income: ['income'] as const,
  projection: ['projection'] as const,
  projectionPeriod: (month?: number, year?: number) => ['projection', month, year] as const,
}

const incomeOptions = queryOptions({ queryKey: incomeKeys.income, queryFn: getIncome })

export function useIncome() {
  return useSuspenseQuery(incomeOptions)
}

/** Starts the income fetch so it runs in parallel with the projection suspense query. */
export function usePrefetchIncome() {
  usePrefetchQuery(incomeOptions)
}

/** Period start (0-based month) and scenario live in the URL, like the purchases filter. */
export function useProjectionParams() {
  const [{ month, year, scenario }, set] = useQueryStates({
    month: parseAsInteger,
    year: parseAsInteger,
    scenario: parseAsStringLiteral(SCENARIOS).withDefault('with'),
  })
  return {
    month: month ?? undefined,
    year: year ?? undefined,
    scenario,
    setPeriod: (next: { month: number; year: number }) => set(next),
    resetPeriod: () => set({ month: null, year: null }),
    setScenario: (value: Scenario) => set({ scenario: value }),
  }
}

export function useProjection() {
  const { month, year } = useProjectionParams()
  return useSuspenseQuery({
    queryKey: incomeKeys.projectionPeriod(month, year),
    queryFn: () => getProjection({ month, year }),
    // Expenses change elsewhere (purchases, anticipations, fixed expenses): always recompute on open
    staleTime: 0,
    refetchOnMount: 'always',
  })
}

/** Vacation receipt estimate for a valid period (non-suspense: feeds an editable suggestion). */
/** Current calendar month of the projection (preview inside the settings dialog). */
export function useCurrentMonthProjection() {
  const now = new Date()
  const month = now.getMonth()
  const year = now.getFullYear()
  return useQuery({
    queryKey: incomeKeys.projectionPeriod(month, year),
    queryFn: () => getProjection({ month, year }),
    select: data => data.months[0] ?? null,
  })
}

export function useVacationEstimate(period: { startDate: string; endDate: string } | null) {
  return useQuery({
    queryKey: ['income', 'vacation-estimate', period?.startDate, period?.endDate],
    queryFn: () => getVacationEstimate(period as { startDate: string; endDate: string }),
    enabled: !!period,
    placeholderData: keepPreviousData,
  })
}

function useIncomeMutation<TVariables>(
  mutationFn: (variables: TVariables) => Promise<void>,
  messages: { success?: string; error: string },
) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: incomeKeys.income })
      queryClient.invalidateQueries({ queryKey: incomeKeys.projection })
      if (messages.success) toast.success(messages.success)
    },
    onError: (error: Error) => toast.error(error.message || messages.error),
  })
}

export const useUpdateIncomeSettings = () =>
  useIncomeMutation(updateIncomeSettings, { error: 'Falhou ao salvar configurações' })
export const useUpsertSalary = () =>
  useIncomeMutation(upsertSalary, { error: 'Falhou ao salvar salário' })
export const useDeleteSalary = () =>
  useIncomeMutation(deleteSalary, {
    success: 'Salário removido',
    error: 'Falhou ao remover salário',
  })
export const useCreateDeduction = () =>
  useIncomeMutation(createDeduction, { error: 'Falhou ao adicionar desconto' })
export const useDeleteDeduction = () =>
  useIncomeMutation(deleteDeduction, { error: 'Falhou ao remover desconto' })
export const useCreateExtraIncome = () =>
  useIncomeMutation(createExtraIncomes, {
    success: 'Renda extra lançada!',
    error: 'Falhou ao lançar renda extra',
  })
export const useUpdateExtraIncome = () =>
  useIncomeMutation(updateExtraIncome, {
    success: 'Renda extra atualizada!',
    error: 'Falhou ao atualizar renda extra',
  })
export const useDeleteExtraIncome = () =>
  useIncomeMutation(deleteExtraIncome, {
    success: 'Renda extra excluída',
    error: 'Falhou ao excluir renda extra',
  })
