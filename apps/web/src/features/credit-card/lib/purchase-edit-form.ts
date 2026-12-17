import type {
  EditLockReason,
  PurchaseEditContext,
} from '@/features/credit-card/api/get-purchase-edit-context'
import type { UpdatePurchaseRequest } from '@/features/credit-card/api/update-purchase'
import type { CreatePurchaseFormValues } from '@/features/credit-card/hooks/forms/use-create-purchase-form'
import { toPayloadMembers } from '@/features/credit-card/lib/build-purchase-payload'
import {
  centsToBRLMask,
  fromDateOnly,
  toDateOnly,
} from '@/features/credit-card/lib/invoice-payment-form'

/** Why money fields are locked, as shown next to them (same wording as the API). */
export const LOCK_REASON_MESSAGES: Record<EditLockReason, string> = {
  invoice_closed: 'Fatura fechada - só descrição e categoria podem ser alteradas',
  invoice_paid: 'Fatura paga - só descrição e categoria podem ser alteradas',
  anticipated: 'Compra com parcelas antecipadas - só descrição e categoria podem ser alteradas',
}

/** Edit context → form values: per-installment value as BRL mask, real member ranges. */
export function editContextToFormValues(context: PurchaseEditContext): CreatePurchaseFormValues {
  return {
    description: context.description,
    category: context.category ?? '',
    purchaseDate: fromDateOnly(context.purchaseDate),
    installmentsCount: context.installmentsCount,
    members: context.members.map(member => ({
      id: member.memberId,
      name: member.name,
      amount: centsToBRLMask(member.installmentAmount),
      startInstallment: member.startInstallment,
      // A range up to the last installment is left open, so it follows a new count.
      endInstallment:
        member.endInstallment === context.installmentsCount ? undefined : member.endInstallment,
    })),
  }
}

export function buildUpdatePurchasePayload({
  pmId,
  kind,
  values,
  applyToSubscription,
}: {
  pmId: string
  kind: PurchaseEditContext['kind']
  values: CreatePurchaseFormValues
  applyToSubscription: boolean
}): UpdatePurchaseRequest {
  return {
    pmId,
    description: values.description,
    category: values.category,
    purchaseDate: toDateOnly(values.purchaseDate),
    installmentsCount: values.installmentsCount,
    members: toPayloadMembers(values.members, values.installmentsCount, kind === 'loan'),
    applyToSubscription,
  }
}
