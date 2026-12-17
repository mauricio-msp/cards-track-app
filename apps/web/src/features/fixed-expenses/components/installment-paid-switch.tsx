import { Switch } from '@/components/ui/switch'
import { useUpdateFixedExpenseInstallment } from '@/features/fixed-expenses/hooks/use-fixed-expense-mutations'

/** Toggles paid/pending for one installment; the visible label keeps status readable without color. */
export function InstallmentPaidSwitch({
  fixedExpenseId,
  number,
  paid,
  label,
}: {
  fixedExpenseId: string
  number: number
  paid: boolean
  label?: string
}) {
  const { mutate, isPending } = useUpdateFixedExpenseInstallment()
  const id = `fixed-expense-${fixedExpenseId}-paid-${number}`

  return (
    <div className="flex items-center gap-2">
      <Switch
        id={id}
        checked={paid}
        disabled={isPending}
        onCheckedChange={checked => mutate({ id: fixedExpenseId, number, paid: checked })}
        aria-label={label ?? `Parcela ${number} paga`}
      />
      <label
        htmlFor={id}
        className={
          paid ? 'text-sm text-green-700 dark:text-green-400' : 'text-sm text-muted-foreground'
        }
      >
        {paid ? 'Paga' : 'Pendente'}
      </label>
    </div>
  )
}
