import type { Control, FieldArrayWithId, FieldErrors, UseFormRegister } from 'react-hook-form'

import { FieldGroup } from '@/components/ui/field'
import { Separator } from '@/components/ui/separator'
import type { ParsedPurchaseAI } from '@/features/credit-card/api/parse-purchase-with-ai'
import { AiField } from '@/features/credit-card/components/forms/fields/ai-field'
import { CategoryField } from '@/features/credit-card/components/forms/fields/category-field'
import { DescriptionField } from '@/features/credit-card/components/forms/fields/description-field'
import { InstallmentsCard } from '@/features/credit-card/components/forms/fields/installments-card'
import { LoanCard } from '@/features/credit-card/components/forms/fields/loan-card'
import { LockableFieldset } from '@/features/credit-card/components/forms/fields/lockable-fieldset'
import {
  MemberAmountsField,
  type MemberRangeMode,
} from '@/features/credit-card/components/forms/fields/member-amounts-field'
import { MembersComboboxField } from '@/features/credit-card/components/forms/fields/members-combobox-field'
import { PurchaseDateField } from '@/features/credit-card/components/forms/fields/purchase-date-field'
import { PurchaseSummary } from '@/features/credit-card/components/forms/fields/purchase-summary'
import { RecurringCard } from '@/features/credit-card/components/forms/fields/recurring-card'
import type { CreatePurchaseFormValues } from '@/features/credit-card/hooks'
import type { Member } from '@/features/member/api/get-members'

export type PurchaseFormFieldsProps = {
  form: {
    control: Control<CreatePurchaseFormValues>
    register: UseFormRegister<CreatePurchaseFormValues>
    errors: FieldErrors<CreatePurchaseFormValues>
    fields: FieldArrayWithId<CreatePurchaseFormValues, 'members', '_rhf_id'>[]
    isPending: boolean
  }
  calendar: {
    open: boolean
    setOpen: (open: boolean) => void
  }
  installments: {
    installmentsEnabled: boolean
    setInstallmentsEnabled: (enabled: boolean) => void
    installmentsCount: number
    totalAmountInCents: number
  }
  members: {
    membersStore: Member[]
    selectedMembersForCombobox: Member[]
    handleMembersChange: (selected: Member[]) => void
  }
  /** Only the create form offers the recurring option. */
  recurring?: {
    isRecurring: boolean
    setIsRecurring: (value: boolean) => void
  }
  /** Only the create form offers the loan option. */
  loan?: {
    isLoan: boolean
    setIsLoan: (value: boolean) => void
  }
  /** Only the create form fills fields from text. */
  ai?: {
    aiText: string
    setAiText: (v: string) => void
    isParsing: boolean
    missingFields: string[]
    parsedFields: ParsedPurchaseAI | null
    unknownMemberNames: string[]
    handleParsePurchase: () => void
  }
  /** Edit form: kind and recurrence are fixed; money fields may be locked (RF-18, RF-20). */
  edit?: {
    isLoan: boolean
    isSubscriptionCharge: boolean
    financialLocked: boolean
    /** Id of the visible lock reason, linked to the locked fields. */
    lockReasonId?: string
  }
}

const noop = () => {}

export function PurchaseFormFields({
  form: { control, register, errors, fields, isPending },
  calendar: { open: calendarOpen, setOpen: setCalendarOpen },
  installments: {
    installmentsEnabled,
    setInstallmentsEnabled,
    installmentsCount,
    totalAmountInCents,
  },
  members: { membersStore, selectedMembersForCombobox, handleMembersChange },
  recurring,
  loan,
  ai,
  edit,
}: PurchaseFormFieldsProps) {
  const isLoan = loan?.isLoan ?? edit?.isLoan ?? false
  const locked = edit?.financialLocked ?? false
  // A subscription charge is a single installment, like a recurring purchase being created.
  const isRecurring = recurring?.isRecurring ?? edit?.isSubscriptionCharge ?? false
  const lockProps = { locked, reasonId: edit?.lockReasonId }
  // RF-24: a subscription charge keeps its member; only the amount can change.
  const memberFixed = edit?.isSubscriptionCharge ?? false
  // A subscription charge is a single installment: no range to detail.
  const rangeMode: MemberRangeMode =
    isLoan || memberFixed ? 'hidden' : locked ? 'readonly' : 'editable'

  return (
    <div className="-mx-4 max-h-[80vh] overflow-y-auto px-4 py-3">
      {ai && (
        <>
          <FieldGroup>
            <AiField
              aiText={ai.aiText}
              setAiText={ai.setAiText}
              isParsing={ai.isParsing}
              isPending={isPending}
              parsedFields={ai.parsedFields}
              missingFields={ai.missingFields}
              unknownMemberNames={ai.unknownMemberNames}
              handleParsePurchase={ai.handleParsePurchase}
            />
          </FieldGroup>

          <Separator className="my-4" />
        </>
      )}

      <FieldGroup>
        <DescriptionField register={register} errors={errors} isPending={isPending} />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <LockableFieldset {...lockProps}>
            <PurchaseDateField
              control={control}
              errors={errors}
              calendarOpen={calendarOpen}
              setCalendarOpen={setCalendarOpen}
              label={isLoan ? 'Data da 1ª prestação' : undefined}
            />
          </LockableFieldset>
          <CategoryField control={control} errors={errors} />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <LockableFieldset {...lockProps} className={recurring ? undefined : 'col-span-2'}>
            <InstallmentsCard
              installmentsEnabled={installmentsEnabled}
              setInstallmentsEnabled={setInstallmentsEnabled}
              isRecurring={isRecurring}
              setIsRecurring={recurring?.setIsRecurring ?? noop}
              register={register}
              errors={errors}
              isPending={isPending}
              disabled={locked}
            />
          </LockableFieldset>
          {recurring && (
            <RecurringCard
              isRecurring={recurring.isRecurring}
              setIsRecurring={recurring.setIsRecurring}
              installmentsEnabled={installmentsEnabled}
              register={register}
              errors={errors}
              isPending={isPending}
            />
          )}
          {loan && (
            <div className="col-span-2">
              <LoanCard isLoan={loan.isLoan} setIsLoan={loan.setIsLoan} />
            </div>
          )}
        </div>

        <LockableFieldset {...lockProps} className="flex flex-col gap-7">
          <MembersComboboxField
            membersStore={membersStore}
            selectedMembersForCombobox={selectedMembersForCombobox}
            handleMembersChange={handleMembersChange}
            errors={errors}
            disabled={locked || memberFixed}
            description={
              memberFixed
                ? 'O membro da cobrança é o da assinatura - para trocar, altere a assinatura'
                : undefined
            }
          />

          {fields.length > 0 && (
            <MemberAmountsField
              fields={fields}
              register={register}
              errors={errors}
              isPending={isPending}
              isLoan={isLoan}
              rangeMode={rangeMode}
              installmentsCount={installmentsCount}
            />
          )}
        </LockableFieldset>
      </FieldGroup>

      <Separator className="my-4" />

      <PurchaseSummary
        totalAmountInCents={totalAmountInCents}
        installmentsEnabled={installmentsEnabled}
        installmentsCount={installmentsCount}
        isLoan={isLoan}
      />
    </div>
  )
}
