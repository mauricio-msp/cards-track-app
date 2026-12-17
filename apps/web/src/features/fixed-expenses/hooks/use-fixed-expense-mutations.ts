import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import {
  createFixedExpense,
  deleteFixedExpense,
  endRecurringFixedExpense,
  payOverdueFixedExpenseInstallments,
  updateFixedExpense,
  updateFixedExpenseInstallment,
} from '@/features/fixed-expenses/api/mutations'
import { fixedExpensesKeys } from '@/features/fixed-expenses/hooks/use-fixed-expenses'

function useInvalidateFixedExpenses() {
  const queryClient = useQueryClient()
  // Prefix key covers list, detail and member-month queries; the salary projection uses them too
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: fixedExpensesKeys.all }),
      queryClient.invalidateQueries({ queryKey: ['projection'] }),
    ])
}

function toastError(fallback: string) {
  return (error: Error) => toast.error(error.message || fallback)
}

export function useCreateFixedExpense() {
  const invalidate = useInvalidateFixedExpenses()
  return useMutation({
    mutationFn: createFixedExpense,
    onSuccess: () => {
      invalidate()
      toast.success('Despesa fixa criada!')
    },
    onError: toastError('Falhou ao criar despesa fixa'),
  })
}

export function useUpdateFixedExpense() {
  const invalidate = useInvalidateFixedExpenses()
  return useMutation({
    mutationFn: updateFixedExpense,
    onSuccess: () => {
      invalidate()
      toast.success('Despesa fixa atualizada!')
    },
    onError: toastError('Falhou ao atualizar despesa fixa'),
  })
}

export function useDeleteFixedExpense() {
  const queryClient = useQueryClient()
  const invalidate = useInvalidateFixedExpenses()
  return useMutation({
    mutationFn: deleteFixedExpense,
    onSuccess: (_data, id) => {
      // Drop the deleted detail first so its refetch (404) cannot flash the error screen
      queryClient.removeQueries({ queryKey: fixedExpensesKeys.detail(id), exact: true })
      invalidate()
      toast.success('Despesa fixa excluída!')
    },
    onError: toastError('Falhou ao excluir despesa fixa'),
  })
}

export function useUpdateFixedExpenseInstallment() {
  const invalidate = useInvalidateFixedExpenses()
  return useMutation({
    mutationFn: updateFixedExpenseInstallment,
    onSuccess: invalidate,
    onError: toastError('Falhou ao atualizar parcela'),
  })
}

export function usePayOverdueFixedExpenseInstallments() {
  const invalidate = useInvalidateFixedExpenses()
  return useMutation({
    mutationFn: payOverdueFixedExpenseInstallments,
    onSuccess: ({ updated }) => {
      invalidate()
      toast.success(
        updated > 0
          ? `${updated} parcela(s) marcada(s) como paga(s)`
          : 'Nenhuma parcela vencida pendente',
      )
    },
    onError: toastError('Falhou ao marcar parcelas vencidas'),
  })
}

export function useEndRecurringFixedExpense() {
  const invalidate = useInvalidateFixedExpenses()
  return useMutation({
    mutationFn: endRecurringFixedExpense,
    onSuccess: () => {
      invalidate()
      toast.success('Despesa recorrente encerrada')
    },
    onError: toastError('Falhou ao encerrar despesa recorrente'),
  })
}
