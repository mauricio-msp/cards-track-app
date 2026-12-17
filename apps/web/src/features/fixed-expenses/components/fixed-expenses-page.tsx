import { Plus, ReceiptText } from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import { CreateFixedExpenseDialog } from '@/features/fixed-expenses/components/create-fixed-expense-dialog'
import { FixedExpenseSummaryCard } from '@/features/fixed-expenses/components/fixed-expense-summary-card'
import { useFixedExpenses } from '@/features/fixed-expenses/hooks/use-fixed-expenses'

export function FixedExpensesPage() {
  const {
    data: { fixedExpenses },
  } = useFixedExpenses()

  return (
    <div className="flex flex-col gap-4 p-4 pt-0">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold">Despesas fixas</h1>
          <p className="text-sm text-muted-foreground">
            Parcelas pagas fora do cartão, como financiamentos e consórcios.
          </p>
        </div>
        {fixedExpenses.length > 0 && (
          <CreateFixedExpenseDialog>
            <Button>
              <Plus className="size-4" />
              Nova despesa
            </Button>
          </CreateFixedExpenseDialog>
        )}
      </div>

      {fixedExpenses.length === 0 ? (
        <Empty className="border border-dashed">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <ReceiptText />
            </EmptyMedia>
            <EmptyTitle>Nenhuma despesa fixa</EmptyTitle>
            <EmptyDescription>
              Cadastre financiamentos, consórcios e outras parcelas pagas fora do cartão.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <CreateFixedExpenseDialog>
              <Button>
                <Plus className="size-4" />
                Nova despesa
              </Button>
            </CreateFixedExpenseDialog>
          </EmptyContent>
        </Empty>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {fixedExpenses.map(expense => (
            <FixedExpenseSummaryCard key={expense.id} expense={expense} />
          ))}
        </div>
      )}
    </div>
  )
}
