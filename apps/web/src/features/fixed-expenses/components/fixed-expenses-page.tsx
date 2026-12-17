import { Plus, ReceiptText } from 'lucide-react'

import { NAV_ITEMS } from '@/components/navigates/nav-items'
import { PageHeader } from '@/components/page-header'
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
import { PendingEstimatesAlert } from '@/features/fixed-expenses/components/pending-estimates-alert'
import { useFixedExpenses } from '@/features/fixed-expenses/hooks/use-fixed-expenses'

export function FixedExpensesPage() {
  const {
    data: { fixedExpenses },
  } = useFixedExpenses()

  return (
    <div className="flex flex-col gap-4 p-4 pt-0">
      <PageHeader>
        <PageHeader.Icon icon={NAV_ITEMS.fixedExpenses.icon} />
        <PageHeader.Title>{NAV_ITEMS.fixedExpenses.name}</PageHeader.Title>
        <PageHeader.Description>
          Pagamentos fora do cartão: financiamentos, consórcios e contas mensais.
        </PageHeader.Description>
        {fixedExpenses.length > 0 && (
          <PageHeader.Action>
            <CreateFixedExpenseDialog>
              <Button>
                <Plus className="size-4" />
                Nova despesa
              </Button>
            </CreateFixedExpenseDialog>
          </PageHeader.Action>
        )}
      </PageHeader>

      <PendingEstimatesAlert />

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
