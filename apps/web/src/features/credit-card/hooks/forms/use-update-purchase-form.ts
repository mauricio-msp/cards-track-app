import { zodResolver } from '@hookform/resolvers/zod'
import React from 'react'
import { useFieldArray, useForm } from 'react-hook-form'

import type { PurchaseEditContext } from '@/features/credit-card/api/get-purchase-edit-context'
import {
  CreatePurchaseFormSchema,
  type CreatePurchaseFormValues,
} from '@/features/credit-card/hooks/forms/use-create-purchase-form'
import { useUpdatePurchase } from '@/features/credit-card/hooks/purchases/use-update-purchase'
import {
  buildUpdatePurchasePayload,
  editContextToFormValues,
} from '@/features/credit-card/lib/purchase-edit-form'
import type { Member } from '@/features/member/api/get-members'
import { useMembers } from '@/features/member/hooks'
import { formatValueToCents } from '@/lib/utils'

export type UpdatePurchaseFormValues = CreatePurchaseFormValues

type UseUpdatePurchaseFormOptions = {
  /** Called after the edit is saved (e.g. to close the dialog). */
  onSuccess?: () => void
}

/**
 * Edit form of one purchase, started from its edit context (real member ranges, lock).
 * Money fields are locked by the caller when `lock.financialLocked`; a subscription
 * charge stays a single-installment, single-member purchase.
 */
export function useUpdatePurchaseForm(
  pmId: string,
  context: PurchaseEditContext,
  { onSuccess }: UseUpdatePurchaseFormOptions = {},
) {
  const { mutateAsync: updatePurchaseFn, isPending } = useUpdatePurchase()
  const {
    data: { members: membersStore },
  } = useMembers()

  const isLoan = context.kind === 'loan'
  const isSubscriptionCharge = context.subscriptionId !== null

  const [calendarOpen, setCalendarOpen] = React.useState(false)
  const [installmentsEnabled, setInstallmentsEnabled] = React.useState(
    context.installmentsCount > 1,
  )
  const [applyToSubscription, setApplyToSubscription] = React.useState(false)

  const form = useForm<UpdatePurchaseFormValues>({
    resolver: zodResolver(CreatePurchaseFormSchema),
    defaultValues: editContextToFormValues(context),
    mode: 'onSubmit',
    reValidateMode: 'onSubmit',
  })

  const { fields, replace } = useFieldArray({
    control: form.control,
    name: 'members',
    keyName: '_rhf_id',
  })

  const watchedMembers = form.watch('members')
  const installmentsCount = form.watch('installmentsCount') || 1

  const currentMembersIds = fields.map(f => f.id)
  const selectedMembersForCombobox = membersStore.filter(m => currentMembersIds.includes(m.id))

  const totalAmountInCents = watchedMembers.reduce((sum, member) => {
    const start = isLoan ? 1 : member.startInstallment
    const end = isLoan ? installmentsCount : (member.endInstallment ?? installmentsCount)
    const installmentsInRange = Math.max(0, end - start + 1)
    const amountInCents = member.amount
      ? (formatValueToCents(member.amount) ?? 0) * installmentsInRange
      : 0
    return sum + amountInCents
  }, 0)

  // RF-14: the option only makes sense once the charge's value actually changed, and
  // only while the subscription is active (otherwise there are no next charges).
  const [chargeMember] = watchedMembers
  const newChargeAmount = chargeMember ? formatValueToCents(chargeMember.amount ?? '') : null
  const amountChanged =
    newChargeAmount !== null && newChargeAmount !== context.members[0]?.installmentAmount
  const canApplyToSubscription =
    isSubscriptionCharge && context.subscriptionAmount !== null && amountChanged

  function handleMembersChange(selected: Member[]) {
    // RF-24: a subscription charge never changes member (the API refuses it too).
    if (isSubscriptionCharge) return
    // A loan belongs to a single member: keep the latest pick.
    const next = isLoan ? selected.slice(-1) : selected
    // Current values, not `fields`: useFieldArray does not track what was typed.
    const current = form.getValues('members')
    replace(
      next.map(m => {
        const existing = current.find(f => f.id === m.id)
        return {
          id: m.id,
          name: m.name,
          amount: existing?.amount || '',
          startInstallment: existing?.startInstallment ?? 1,
          endInstallment: existing?.endInstallment ?? undefined,
        }
      }),
    )
  }

  function handleSetInstallmentsEnabled(value: boolean) {
    // A loan is always installment-based; a subscription charge never is.
    if ((!value && isLoan) || (value && isSubscriptionCharge)) return
    setInstallmentsEnabled(value)
    if (!value) form.setValue('installmentsCount', 1)
  }

  async function onSubmit(values: UpdatePurchaseFormValues) {
    try {
      await updatePurchaseFn(
        buildUpdatePurchasePayload({
          pmId,
          kind: context.kind,
          values,
          applyToSubscription: canApplyToSubscription && applyToSubscription,
        }),
      )
    } catch {
      // The mutation's onError already shows the server message; keep the dialog open.
      return
    }
    onSuccess?.()
  }

  return {
    form,
    fields,
    isPending,
    onSubmit: form.handleSubmit(onSubmit),
    lock: context.lock,
    isLoan,
    isSubscriptionCharge,
    calendar: { open: calendarOpen, setOpen: setCalendarOpen },
    installments: {
      installmentsEnabled,
      setInstallmentsEnabled: handleSetInstallmentsEnabled,
      installmentsCount,
      totalAmountInCents,
    },
    members: { membersStore, selectedMembersForCombobox, handleMembersChange },
    subscription: {
      canApply: canApplyToSubscription,
      /** Current subscription amount and the one it would change to (cents). */
      currentAmount: context.subscriptionAmount,
      newAmount: newChargeAmount,
      apply: applyToSubscription,
      setApply: setApplyToSubscription,
    },
  }
}
