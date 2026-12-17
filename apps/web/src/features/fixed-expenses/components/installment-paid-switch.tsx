import { useState } from 'react'

import { Switch } from '@/components/ui/switch'
import { ConfirmAmountDialog } from '@/features/fixed-expenses/components/confirm-amount-dialog'
import { useUpdateFixedExpenseInstallment } from '@/features/fixed-expenses/hooks/use-fixed-expense-mutations'

/**
 * Toggles paid/pending for one installment; the visible label keeps status readable without color.
 * Paying a variable bill still estimated first asks its real amount (`estimated` carries what the
 * dialog needs).
 */
export function InstallmentPaidSwitch({
  fixedExpenseId,
  number,
  paid,
  subject,
  estimated,
}: {
  fixedExpenseId: string
  number: number
  paid: boolean
  /** What is being paid, read before the status (e.g. "Conta de Mar/27"); visible label alone is just "Pendente" */
  subject?: string
  estimated?: { name: string; dueDate: string; amount: number }
}) {
  const { mutate, isPending } = useUpdateFixedExpenseInstallment()
  const [confirming, setConfirming] = useState(false)
  const id = `fixed-expense-${fixedExpenseId}-paid-${number}`

  function handleChange(checked: boolean) {
    if (checked && estimated) {
      setConfirming(true)
      return
    }
    mutate({ id: fixedExpenseId, number, paid: checked })
  }

  return (
    <div className="flex items-center gap-2">
      <Switch id={id} checked={paid} disabled={isPending} onCheckedChange={handleChange} />
      <label
        htmlFor={id}
        className={
          paid ? 'text-sm text-green-700 dark:text-green-400' : 'text-sm text-muted-foreground'
        }
      >
        <span className="sr-only">{subject ?? `Parcela ${number}`}:</span>{' '}
        {paid ? 'Paga' : 'Pendente'}
      </label>
      {estimated && (
        <ConfirmAmountDialog
          // A re-estimate changes the amount: remount so the field starts from the new estimate
          key={estimated.amount}
          open={confirming}
          onOpenChange={setConfirming}
          fixedExpenseId={fixedExpenseId}
          number={number}
          name={estimated.name}
          dueDate={estimated.dueDate}
          estimate={estimated.amount}
          markPaid
        />
      )}
    </div>
  )
}
