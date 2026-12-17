import { CircleStop, Loader } from 'lucide-react'
import { type ReactElement, useState } from 'react'

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { FixedExpenseInstallment } from '@/features/fixed-expenses/api/schemas'
import { useEndRecurringFixedExpense } from '@/features/fixed-expenses/hooks/use-fixed-expense-mutations'
import { formatIsoDate, toIsoDate } from '@/features/fixed-expenses/lib/schedule'

/** Cancels a recurring bill: the user picks the last due date to keep (e.g. last internet bill). */
export function EndRecurringDialog({
  fixedExpenseId,
  installments,
  children,
}: {
  fixedExpenseId: string
  installments: FixedExpenseInstallment[]
  children: ReactElement
}) {
  const today = toIsoDate(new Date())
  // Keep at least everything already paid; offer from the last paid (or today) onwards
  const lastPaid = installments.filter(i => i.paidAt).at(-1)?.dueDate
  const options = installments.filter(i => i.dueDate >= (lastPaid ?? today) || i.paidAt)
  const candidates = options.filter(i => i.dueDate >= (lastPaid ?? today)).slice(0, 13)
  const [lastDueDate, setLastDueDate] = useState(candidates[0]?.dueDate ?? '')
  const endRecurring = useEndRecurringFixedExpense()

  return (
    <AlertDialog>
      <AlertDialogTrigger render={children} />
      <AlertDialogContent size="sm">
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2">
            <CircleStop className="size-4" aria-hidden="true" />
            Encerrar despesa recorrente?
          </AlertDialogTitle>
          <AlertDialogDescription>
            Os vencimentos depois da data escolhida que ainda não foram pagos serão removidos.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <Field className="gap-1">
          <FieldLabel>Último vencimento a manter</FieldLabel>
          <Select
            items={candidates.map(installment => ({
              value: installment.dueDate,
              label: `${formatIsoDate(installment.dueDate)}${installment.paidAt ? ' (paga)' : ''}`,
            }))}
            value={lastDueDate || null}
            onValueChange={value => setLastDueDate(value ?? '')}
          >
            <SelectTrigger aria-label="Último vencimento a manter">
              <SelectValue placeholder="Selecione" />
            </SelectTrigger>
            <SelectContent alignItemWithTrigger={false}>
              <SelectGroup>
                {candidates.map(installment => (
                  <SelectItem key={installment.number} value={installment.dueDate}>
                    {formatIsoDate(installment.dueDate)}
                    {installment.paidAt ? ' (paga)' : ''}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          <FieldDescription>
            Ex.: a última fatura da internet antes do cancelamento.
          </FieldDescription>
        </Field>

        <AlertDialogFooter>
          <AlertDialogCancel variant="outline">Cancelar</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={!lastDueDate || endRecurring.isPending}
            onClick={event => {
              event.preventDefault()
              endRecurring.mutate({ id: fixedExpenseId, lastDueDate })
            }}
          >
            {endRecurring.isPending && <Loader className="animate-spin" />}
            Encerrar
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
