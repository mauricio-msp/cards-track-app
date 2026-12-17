import { Link, useNavigate } from '@tanstack/react-router'
import { ArrowLeft, CheckCheck, CircleStop, Loader, PencilLine, Trash2 } from 'lucide-react'
import { useState } from 'react'

import { ActionAlertDialog } from '@/components/action-alert-dialog'
import { Button } from '@/components/ui/button'
import { HiddenValue } from '@/components/ui/hidden-value'
import { Progress } from '@/components/ui/progress'
import { EditFixedExpenseDialog } from '@/features/fixed-expenses/components/edit-fixed-expense-dialog'
import { EndRecurringDialog } from '@/features/fixed-expenses/components/end-recurring-dialog'
import { ExpenseTypeBadge } from '@/features/fixed-expenses/components/expense-type-badge'
import { FixedExpenseSchedule } from '@/features/fixed-expenses/components/fixed-expense-schedule'
import {
  useDeleteFixedExpense,
  usePayOverdueFixedExpenseInstallments,
} from '@/features/fixed-expenses/hooks/use-fixed-expense-mutations'
import { useFixedExpense } from '@/features/fixed-expenses/hooks/use-fixed-expenses'
import { formatIsoDate, isDueByToday } from '@/features/fixed-expenses/lib/schedule'
import { formatPrice } from '@/lib/utils'

export function FixedExpenseDetailPage({ id }: { id: string }) {
  const navigate = useNavigate()
  const [deleteOpen, setDeleteOpen] = useState(false)
  const {
    data: { fixedExpense: expense, installments },
  } = useFixedExpense(id)
  const payOverdue = usePayOverdueFixedExpenseInstallments()
  const deleteExpense = useDeleteFixedExpense()

  const hasPendingDue = installments.some(i => !i.paidAt && isDueByToday(i.dueDate))
  const recurring = expense.kind === 'recurring'
  const progress = expense.installmentsCount
    ? Math.round((expense.paidCount / expense.installmentsCount) * 100)
    : 0
  const lastDueDate = installments.at(-1)?.dueDate

  function handleConfirmDelete() {
    deleteExpense.mutate(id, {
      onSuccess: () => {
        setDeleteOpen(false)
        navigate({ to: '/fixed-expenses' })
      },
    })
  }

  return (
    <div className="flex flex-col gap-4 p-4 pt-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button
          variant="ghost"
          size="sm"
          render={<Link to="/fixed-expenses" />}
          nativeButton={false}
        >
          <ArrowLeft />
          Despesas fixas
        </Button>
        <div className="flex flex-wrap items-center gap-2">
          {hasPendingDue && (
            <Button
              variant="outline"
              disabled={payOverdue.isPending}
              onClick={() => payOverdue.mutate(id)}
            >
              {payOverdue.isPending ? <Loader className="animate-spin" /> : <CheckCheck />}
              Marcar vencidas como pagas
            </Button>
          )}
          <EditFixedExpenseDialog expense={expense} installments={installments}>
            <Button variant="outline">
              <PencilLine />
              Editar
            </Button>
          </EditFixedExpenseDialog>
          {recurring && !expense.endedOn && (
            <EndRecurringDialog fixedExpenseId={id} installments={installments}>
              <Button variant="outline">
                <CircleStop />
                Encerrar
              </Button>
            </EndRecurringDialog>
          )}
          <Button variant="outline" onClick={() => setDeleteOpen(true)}>
            <Trash2 />
            Excluir
          </Button>
        </div>
      </div>

      <section
        aria-labelledby="fixed-expense-title"
        className="flex flex-col gap-4 rounded-2xl border bg-card p-4"
      >
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 id="fixed-expense-title" className="text-xl font-semibold">
              {expense.name}
            </h1>
            <ExpenseTypeBadge kind={expense.kind} variableAmount={expense.variableAmount} />
          </div>
          <p className="text-sm text-muted-foreground">
            {expense.memberName} ·{' '}
            {expense.variableAmount
              ? `vence por volta do dia ${expense.dueDay}`
              : `vence todo dia ${expense.dueDay}`}
            {recurring
              ? expense.endedOn
                ? ` · encerrada em ${formatIsoDate(expense.endedOn)}`
                : ' · sem data de término'
              : lastDueDate && ` · termina em ${formatIsoDate(lastDueDate)}`}
          </p>
        </div>

        {!recurring && (
          <div className="flex flex-col gap-1.5">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Parcelas pagas</span>
              <span className="font-medium tabular-nums">
                {expense.paidCount}/{expense.installmentsCount}
              </span>
            </div>
            <Progress value={progress} aria-label={`${progress}% das parcelas pagas`} />
          </div>
        )}

        <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-muted-foreground">Total pago</dt>
            <dd className="text-lg font-semibold tabular-nums">
              <HiddenValue placeholder="****">{formatPrice(expense.paidAmount / 100)}</HiddenValue>
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">
              {recurring ? 'Próximas 12 contas' : 'Saldo restante'}
              {expense.hasEstimatedRemaining && ' (estimado)'}
            </dt>
            <dd className="text-lg font-semibold tabular-nums">
              <HiddenValue placeholder="****">
                {formatPrice(expense.remainingAmount / 100)}
              </HiddenValue>
            </dd>
          </div>
          {expense.nextInstallment && (
            <div>
              <dt className="text-muted-foreground">
                {recurring ? 'Próxima conta' : 'Próxima parcela'}
              </dt>
              <dd className="text-lg font-semibold tabular-nums">
                {formatIsoDate(expense.nextInstallment.dueDate)}
              </dd>
            </div>
          )}
        </dl>
      </section>

      <FixedExpenseSchedule
        fixedExpenseId={expense.id}
        installments={installments}
        recurring={recurring}
        name={expense.name}
        variableAmount={expense.variableAmount}
      />

      <ActionAlertDialog
        open={deleteOpen}
        icon={<Trash2 />}
        title="Excluir despesa fixa?"
        intent="destructive"
        isLoading={deleteExpense.isPending}
        content={
          <p>
            <strong>{expense.name}</strong> e todos os {installments.length} vencimentos serão
            removidas permanentemente.
          </p>
        }
        actionLabel="Excluir"
        onConfirm={handleConfirmDelete}
        onOpenChange={setDeleteOpen}
      />
    </div>
  )
}
