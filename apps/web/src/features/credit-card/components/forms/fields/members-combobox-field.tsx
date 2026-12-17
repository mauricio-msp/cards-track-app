import { Combobox as ComboboxPrimitive } from '@base-ui/react'
import { XIcon } from 'lucide-react'
import React from 'react'
import type { FieldErrors } from 'react-hook-form'

import { Button } from '@/components/ui/button'
import {
  Combobox,
  ComboboxChip,
  ComboboxChips,
  ComboboxChipsInput,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxItem,
  ComboboxList,
  ComboboxValue,
  useComboboxAnchor,
} from '@/components/ui/combobox'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import type { CreatePurchaseFormValues } from '@/features/credit-card/hooks'
import type { Member } from '@/features/member/api/get-members'

type MembersComboboxFieldProps = {
  membersStore: Member[]
  selectedMembersForCombobox: Member[]
  handleMembersChange: (selected: Member[]) => void
  errors: FieldErrors<CreatePurchaseFormValues>
  disabled?: boolean
  /** Visible hint linked to the field (e.g. why the members cannot change). */
  description?: string
}

export function MembersComboboxField({
  membersStore,
  selectedMembersForCombobox,
  handleMembersChange,
  errors,
  disabled = false,
  description,
}: MembersComboboxFieldProps) {
  const anchor = useComboboxAnchor()
  const descriptionId = React.useId()
  // With useFieldArray, react-hook-form keeps array-level errors (e.g. "no members") in `root`.
  const errorMessage = errors.members?.message ?? errors.members?.root?.message

  return (
    <Field data-invalid={!!errorMessage} className="gap-1">
      <FieldLabel>Selecionar membros</FieldLabel>
      <Combobox
        multiple
        disabled={disabled}
        items={membersStore}
        value={selectedMembersForCombobox}
        onValueChange={(selected: Member[]) => handleMembersChange(selected)}
      >
        <ComboboxChips ref={anchor} className="w-full">
          <ComboboxValue>
            {(values: Member[]) => (
              <React.Fragment>
                {values.map(value => (
                  <ComboboxChip key={value.id} showRemove={false}>
                    {value.name}
                    <ComboboxPrimitive.ChipRemove
                      render={<Button variant="ghost" size="icon-xs" />}
                      className="-ml-1 opacity-50 hover:opacity-100"
                      data-slot="combobox-chip-remove"
                      aria-label={`Remover ${value.name}`}
                    >
                      <XIcon className="pointer-events-none" aria-hidden />
                    </ComboboxPrimitive.ChipRemove>
                  </ComboboxChip>
                ))}
                <ComboboxChipsInput
                  placeholder="Adicione um ou mais membros"
                  aria-invalid={!!errorMessage}
                  aria-describedby={description ? descriptionId : undefined}
                />
              </React.Fragment>
            )}
          </ComboboxValue>
        </ComboboxChips>

        <ComboboxContent anchor={anchor} className="pointer-events-auto">
          <ComboboxEmpty>Nenhum membro encontrado.</ComboboxEmpty>
          <ComboboxList>
            {(item: Member) => (
              <ComboboxItem key={item.id} value={item}>
                {item.name}
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
      {description && <FieldDescription id={descriptionId}>{description}</FieldDescription>}
      {errorMessage && <FieldError>{errorMessage}</FieldError>}
    </Field>
  )
}
