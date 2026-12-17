import { Loader, Lock, RotateCw, Save } from 'lucide-react'
import { type ReactElement, useId, useState } from 'react'
import type { z } from 'zod'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Field, FieldContent, FieldDescription, FieldLabel } from '@/components/ui/field'
import { Skeleton } from '@/components/ui/skeleton'
import type { GetCardPurchasesItem } from '@/features/credit-card/api/get-card-purchases'
import type { PurchaseEditContext } from '@/features/credit-card/api/get-purchase-edit-context'
import { PurchaseFormFields } from '@/features/credit-card/components/forms/purchase-form-fields'
import { useUpdatePurchaseForm } from '@/features/credit-card/hooks/forms/use-update-purchase-form'
import { usePurchaseEditContext } from '@/features/credit-card/hooks/purchases/use-purchase-edit-context'
import { LOCK_REASON_MESSAGES } from '@/features/credit-card/lib/purchase-edit-form'
import { formatPrice } from '@/lib/utils'

type Purchase = z.infer<typeof GetCardPurchasesItem>

interface UpdatePurchaseFormProps {
  purchase: Purchase
  children?: ReactElement
  open?: boolean
  onOpenChange?: (open: boolean) => void
}

const FORM_ID = 'form-update-purchase'

export function UpdatePurchaseForm({
  purchase,
  children,
  open: openProp,
  onOpenChange,
}: UpdatePurchaseFormProps) {
  const [innerOpen, setInnerOpen] = useState(false)
  const open = openProp ?? innerOpen
  const setOpen = onOpenChange ?? setInnerOpen

  return (
    <Dialog open={open} onOpenChange={next => setOpen(next)}>
      {children ? <DialogTrigger render={children} /> : null}

      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Editar despesa</DialogTitle>
          <DialogDescription>Atualize as informações da despesa selecionada.</DialogDescription>
        </DialogHeader>

        <UpdatePurchaseBody
          pmId={purchase.purchaseMemberId}
          open={open}
          onSaved={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  )
}

function UpdatePurchaseBody({
  pmId,
  open,
  onSaved,
}: {
  pmId: string
  open: boolean
  onSaved: () => void
}) {
  const { data, isPending, isError, error, refetch, isRefetching } = usePurchaseEditContext(pmId, {
    enabled: open,
  })

  if (isPending) {
    return (
      <div className="flex flex-col gap-4" aria-busy="true" aria-label="Carregando despesa">
        <Skeleton className="h-9 w-full" />
        <div className="grid grid-cols-2 gap-4">
          <Skeleton className="h-9" />
          <Skeleton className="h-9" />
        </div>
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-9 w-full" />
      </div>
    )
  }

  if (isError) {
    return (
      <div className="flex flex-col items-start gap-3" role="alert">
        <p className="text-sm text-muted-foreground">
          {error.message || 'Não foi possível carregar a despesa.'}
        </p>
        <Button variant="outline" onClick={() => refetch()} disabled={isRefetching}>
          <RotateCw className={isRefetching ? 'size-4 animate-spin' : 'size-4'} />
          Tentar novamente
        </Button>
      </div>
    )
  }

  return <UpdatePurchaseEditor pmId={pmId} context={data} onSaved={onSaved} />
}

function UpdatePurchaseEditor({
  pmId,
  context,
  onSaved,
}: {
  pmId: string
  context: PurchaseEditContext
  onSaved: () => void
}) {
  const lockReasonId = useId()
  const applyId = useId()
  const {
    form,
    fields,
    isPending,
    onSubmit,
    lock,
    isLoan,
    isSubscriptionCharge,
    calendar,
    installments,
    members,
    subscription,
  } = useUpdatePurchaseForm(pmId, context, { onSuccess: onSaved })

  const {
    control,
    register,
    formState: { errors },
  } = form

  return (
    <>
      <form id={FORM_ID} onSubmit={onSubmit} className="flex flex-col gap-4">
        {lock.financialLocked && lock.reason && (
          <Alert>
            <Lock />
            <AlertTitle>Valores bloqueados</AlertTitle>
            <AlertDescription id={lockReasonId}>
              {LOCK_REASON_MESSAGES[lock.reason]}
            </AlertDescription>
          </Alert>
        )}

        <PurchaseFormFields
          form={{ control, register, errors, fields, isPending }}
          calendar={calendar}
          installments={installments}
          members={members}
          edit={{
            isLoan,
            isSubscriptionCharge,
            financialLocked: lock.financialLocked,
            // Only link to the reason while it is rendered.
            lockReasonId: lock.reason ? lockReasonId : undefined,
          }}
        />

        {subscription.canApply && (
          <Field orientation="horizontal">
            <Checkbox
              id={applyId}
              checked={subscription.apply}
              onCheckedChange={checked => subscription.setApply(checked)}
              disabled={isPending}
            />
            <FieldContent>
              <FieldLabel htmlFor={applyId}>Aplicar novo valor às próximas cobranças</FieldLabel>
              {subscription.currentAmount !== null && subscription.newAmount !== null && (
                <FieldDescription>
                  A assinatura passa de {formatPrice(subscription.currentAmount / 100)} para{' '}
                  {formatPrice(subscription.newAmount / 100)} a partir da próxima cobrança.
                </FieldDescription>
              )}
            </FieldContent>
          </Field>
        )}
      </form>

      <DialogFooter>
        <DialogClose render={<Button disabled={isPending} variant="outline" />}>
          Cancelar
        </DialogClose>
        <Button type="submit" form={FORM_ID} className="cursor-pointer" disabled={isPending}>
          {isPending ? <Loader className="size-4 animate-spin" /> : <Save className="size-4" />}
          {isPending ? 'Salvando...' : 'Salvar alterações'}
        </Button>
      </DialogFooter>
    </>
  )
}
