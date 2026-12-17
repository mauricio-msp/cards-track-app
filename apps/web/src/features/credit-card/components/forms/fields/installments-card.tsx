import { Layers } from 'lucide-react'
import type { FieldErrors, UseFormRegister } from 'react-hook-form'

import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from '@/components/ui/input-group'
import { Separator } from '@/components/ui/separator'
import { Switch } from '@/components/ui/switch'
import type { CreatePurchaseFormValues } from '@/features/credit-card/hooks'

type InstallmentsCardProps = {
  installmentsEnabled: boolean
  setInstallmentsEnabled: (enabled: boolean) => void
  isRecurring: boolean
  setIsRecurring: (value: boolean) => void
  register: UseFormRegister<CreatePurchaseFormValues>
  errors: FieldErrors<CreatePurchaseFormValues>
  isPending: boolean
  /** Edit lock: the toggle (a Base UI Switch, not a native control) cannot change. */
  disabled?: boolean
}

export function InstallmentsCard({
  installmentsEnabled,
  setInstallmentsEnabled,
  isRecurring,
  setIsRecurring,
  register,
  errors,
  isPending,
  disabled = false,
}: InstallmentsCardProps) {
  return (
    <div
      data-active={installmentsEnabled || undefined}
      data-disabled={isRecurring || disabled || undefined}
      className="flex flex-col gap-3 rounded-lg border p-3 transition-colors data-active:border-primary/50 data-active:bg-primary/5 data-disabled:pointer-events-none data-disabled:opacity-50"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="flex items-center gap-1 text-sm leading-tight font-medium">
            <Layers className="size-4 text-primary" />
            Compra parcelada
          </p>
          <span className="mt-0.5 text-xs text-muted-foreground">
            Ative se a compra foi feita em parcelas.
          </span>
        </div>

        <Switch
          id="switch-purchase"
          checked={installmentsEnabled}
          disabled={isRecurring || disabled}
          onCheckedChange={v => {
            setInstallmentsEnabled(v)
            if (v) setIsRecurring(false)
          }}
        />
      </div>

      {installmentsEnabled && (
        <>
          <Separator />
          <Field data-invalid={!!errors.installmentsCount} className="w-40 gap-1">
            <FieldLabel htmlFor="installmentsCount">Número de parcelas</FieldLabel>
            <InputGroup className="dark:bg-background">
              <InputGroupAddon>
                <InputGroupText>Em</InputGroupText>
              </InputGroupAddon>
              <InputGroupInput
                id="installmentsCount"
                disabled={isPending}
                placeholder="0"
                aria-invalid={!!errors.installmentsCount}
                {...register('installmentsCount', { valueAsNumber: true })}
              />
              <InputGroupAddon align="inline-end">
                <InputGroupText>x</InputGroupText>
              </InputGroupAddon>
            </InputGroup>
            {errors.installmentsCount && (
              <FieldError>{errors.installmentsCount.message}</FieldError>
            )}
          </Field>
        </>
      )}
    </div>
  )
}
