import { CircleQuestionMark } from 'lucide-react'
import type { FieldArrayWithId, FieldErrors, UseFormRegister } from 'react-hook-form'

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from '@/components/ui/input-group'
import { Separator } from '@/components/ui/separator'
import type { CreatePurchaseFormValues } from '@/features/credit-card/hooks'
import { applyBRLMask } from '@/lib/utils'

/**
 * How each member's installment range shows: `editable` (accordion with inputs),
 * `readonly` (edit lock: the range as text, since a disabled trigger would hide it) or
 * `hidden` (loans and single-installment charges have no range to pick).
 */
export type MemberRangeMode = 'editable' | 'readonly' | 'hidden'

type MemberAmountsFieldProps = {
  fields: FieldArrayWithId<CreatePurchaseFormValues, 'members', '_rhf_id'>[]
  register: UseFormRegister<CreatePurchaseFormValues>
  errors: FieldErrors<CreatePurchaseFormValues>
  isPending: boolean
  /** Loans are described by their installment value instead of a per-installment split. */
  isLoan?: boolean
  rangeMode?: MemberRangeMode
  /** Last installment, shown for a member whose range runs to the end. */
  installmentsCount: number
}

export function MemberAmountsField({
  fields,
  register,
  errors,
  isPending,
  isLoan = false,
  rangeMode = isLoan ? 'hidden' : 'editable',
  installmentsCount,
}: MemberAmountsFieldProps) {
  return (
    <div className="flex flex-col gap-4 rounded-lg border bg-background p-4">
      <p className="flex gap-1 text-xs text-muted-foreground">
        <CircleQuestionMark className="size-4" />
        {isLoan ? (
          <span>
            Informe o <strong>valor da prestação</strong>. Total do empréstimo calculado
            automaticamente.
          </span>
        ) : (
          <span>
            Defina quanto cada membro paga por <strong>parcela</strong>. Total calculado
            automaticamente.
          </span>
        )}
      </p>

      <Separator />

      {fields.map((member, index) => {
        const { onChange: onAmountChange, ...amountRegister } = register(`members.${index}.amount`)

        return (
          <Field
            key={member._rhf_id}
            data-invalid={!!errors.members?.[index]?.amount}
            className="gap-1 border-b last:border-0"
          >
            <Accordion className="w-full">
              <AccordionItem value={`item-${index}`}>
                <div className="flex items-start justify-between gap-4 p-4">
                  <div className="flex min-w-30 flex-col items-start">
                    <FieldLabel htmlFor={`amount-${index}`} className="font-bold text-white">
                      {member.name}:
                    </FieldLabel>
                    {rangeMode === 'readonly' && (
                      <span className="text-xs text-muted-foreground">
                        Parcelas {member.startInstallment} a{' '}
                        {member.endInstallment ?? installmentsCount}
                      </span>
                    )}
                    {rangeMode === 'editable' && (
                      <AccordionTrigger className="flex items-center border px-0.5 py-0 text-[10px] tracking-wider text-zinc-500 uppercase hover:text-zinc-300 hover:no-underline">
                        Detalhar parcelas
                      </AccordionTrigger>
                    )}
                  </div>

                  <div className="flex flex-col gap-1">
                    <InputGroup>
                      <InputGroupAddon>
                        <InputGroupText>R$</InputGroupText>
                      </InputGroupAddon>
                      <InputGroupInput
                        id={`amount-${index}`}
                        disabled={isPending}
                        aria-invalid={!!errors.members?.[index]?.amount}
                        placeholder="0,00"
                        inputMode="numeric"
                        onChange={e => {
                          e.target.value = applyBRLMask(e.target.value)
                          onAmountChange(e)
                        }}
                        {...amountRegister}
                      />
                      <InputGroupAddon align="inline-end">
                        <InputGroupText>BRL</InputGroupText>
                      </InputGroupAddon>
                    </InputGroup>
                    {errors.members?.[index]?.amount && (
                      <FieldError>{errors.members?.[index]?.amount.message}</FieldError>
                    )}
                  </div>
                </div>

                {rangeMode === 'editable' && (
                  <AccordionContent className="border-t border-zinc-800/50 bg-zinc-900/20 px-4 pt-2 pb-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <FieldLabel
                          htmlFor={`start-${index}`}
                          className="text-[10px] font-bold text-zinc-500 uppercase"
                        >
                          Parcela inicial
                        </FieldLabel>
                        <InputGroupInput
                          id={`start-${index}`}
                          placeholder="1"
                          {...register(`members.${index}.startInstallment`, {
                            valueAsNumber: true,
                          })}
                          className="h-8 rounded-md border"
                        />
                        {errors.members?.[index]?.startInstallment && (
                          <FieldError className="text-[12px] font-medium">
                            {errors.members[index].startInstallment.message}
                          </FieldError>
                        )}
                      </div>
                      <div className="space-y-1.5">
                        <FieldLabel
                          htmlFor={`end-${index}`}
                          className="text-[10px] font-bold text-zinc-500 uppercase"
                        >
                          Parcela final
                        </FieldLabel>
                        <InputGroupInput
                          id={`end-${index}`}
                          placeholder="10"
                          {...register(`members.${index}.endInstallment`, {
                            setValueAs: (v: string) => (v === '' ? undefined : parseInt(v, 10)),
                          })}
                          className="h-8 rounded-md border"
                        />
                        {errors.members?.[index]?.endInstallment && (
                          <FieldError className="text-[12px] font-medium">
                            {errors.members[index].endInstallment.message}
                          </FieldError>
                        )}
                      </div>
                    </div>
                    <p className="mt-2 text-[10px] text-zinc-600 italic">
                      Define o intervalo de parcelas sob responsabilidade deste membro.
                    </p>
                  </AccordionContent>
                )}
              </AccordionItem>
            </Accordion>
          </Field>
        )
      })}
    </div>
  )
}
