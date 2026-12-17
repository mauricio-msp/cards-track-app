import { PencilLine, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'

import { ActionAlertDialog } from '@/components/action-alert-dialog'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { HiddenValue } from '@/components/ui/hidden-value'
import { formatIsoDate } from '@/features/fixed-expenses/lib/schedule'
import { EXTRA_INCOME_LABELS, type ExtraIncome } from '@/features/projection/api/schemas'
import { ExtraIncomeDialog } from '@/features/projection/components/extra-income-dialog'
import { useDeleteExtraIncome, useIncome } from '@/features/projection/hooks/use-income'
import { MONTHS } from '@/helpers/months'
import { formatPrice } from '@/lib/utils'

/** Upcoming and past extra incomes with edit/delete (RF-4, RF-6). */
export function ExtraIncomesList() {
  const {
    data: { extras },
  } = useIncome()
  const deleteExtra = useDeleteExtraIncome()
  const [toDelete, setToDelete] = useState<ExtraIncome | null>(null)

  return (
    <Card>
      <CardHeader>
        <CardTitle>Rendas extras</CardTitle>
        <CardDescription>
          Férias, 13º e saque-aniversário entram no cenário "Com extras".
        </CardDescription>
        <CardAction>
          <ExtraIncomeDialog>
            <Button size="sm" variant="outline">
              <Plus />
              Adicionar
            </Button>
          </ExtraIncomeDialog>
        </CardAction>
      </CardHeader>
      <CardContent>
        {extras.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhuma renda extra lançada.</p>
        ) : (
          <ul className="flex flex-col divide-y">
            {extras.map(extra => (
              <li key={extra.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                <div className="min-w-0">
                  <p className="truncate font-medium">
                    {EXTRA_INCOME_LABELS[extra.kind]}
                    {extra.description && (
                      <span className="font-normal text-muted-foreground">
                        {' '}
                        · {extra.description}
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {extra.startDate && extra.endDate
                      ? `${formatIsoDate(extra.startDate)} a ${formatIsoDate(extra.endDate)} · pago em ${MONTHS[extra.month]}/${extra.year}`
                      : extra.receivedDay
                        ? `${String(extra.receivedDay).padStart(2, '0')}/${MONTHS[extra.month]}/${extra.year}`
                        : `${MONTHS[extra.month]}/${extra.year}`}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <span className="mr-1 font-semibold text-green-700 tabular-nums dark:text-green-400">
                    +{' '}
                    <HiddenValue placeholder="****">{formatPrice(extra.amount / 100)}</HiddenValue>
                  </span>
                  <ExtraIncomeDialog extra={extra}>
                    <Button
                      size="icon-xs"
                      variant="ghost"
                      aria-label={`Editar ${EXTRA_INCOME_LABELS[extra.kind]} de ${MONTHS[extra.month]}/${extra.year}`}
                    >
                      <PencilLine />
                    </Button>
                  </ExtraIncomeDialog>
                  <Button
                    size="icon-xs"
                    variant="ghost"
                    aria-label={`Excluir ${EXTRA_INCOME_LABELS[extra.kind]} de ${MONTHS[extra.month]}/${extra.year}`}
                    onClick={() => setToDelete(extra)}
                  >
                    <Trash2 />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>

      <ActionAlertDialog
        open={!!toDelete}
        icon={<Trash2 />}
        title="Excluir renda extra?"
        intent="destructive"
        isLoading={deleteExtra.isPending}
        content={
          <p>
            {toDelete &&
              `${EXTRA_INCOME_LABELS[toDelete.kind]} de ${MONTHS[toDelete.month]}/${toDelete.year}`}{' '}
            deixará de contar na projeção.
          </p>
        }
        actionLabel="Excluir"
        onConfirm={() =>
          toDelete && deleteExtra.mutate(toDelete.id, { onSuccess: () => setToDelete(null) })
        }
        onOpenChange={open => !open && setToDelete(null)}
      />
    </Card>
  )
}
