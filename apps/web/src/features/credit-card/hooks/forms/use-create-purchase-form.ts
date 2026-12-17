import { zodResolver } from '@hookform/resolvers/zod'
import { useParams } from '@tanstack/react-router'
import React from 'react'
import { useFieldArray, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'

import type { ParsedPurchaseAI } from '@/features/credit-card/api/parse-purchase-with-ai'
import { useParsePurchaseWithAI } from '@/features/credit-card/hooks/forms/use-parse-purchase-with-ai'
import { useCreatePurchase } from '@/features/credit-card/hooks/purchases/use-create-purchase'
import { buildPurchasePayload } from '@/features/credit-card/lib/build-purchase-payload'
import type { Member } from '@/features/member/api/get-members'
import { useMembers } from '@/features/member/hooks'
import { formatValueToCents } from '@/lib/utils'

/** Shared by the create and edit forms (same fields; edit ignores `billingDay`). */
export const CreatePurchaseFormSchema = z.object({
  description: z.string().min(1, 'Descrição é obrigatória'),
  members: z
    .array(
      z
        .object({
          id: z.string(),
          name: z.string(),
          amount: z
            .string()
            .min(1, { error: 'Valor é obrigatório', abort: true })
            .refine(
              value => (formatValueToCents(value) ?? 0) > 0,
              'Informe um valor maior que zero',
            ),
          startInstallment: z
            .number('Deve ser um número')
            .int('Deve ser um número inteiro')
            .positive('Deve ser maior que zero'),
          endInstallment: z
            .number('Deve ser um número')
            .int('Deve ser um número inteiro')
            .positive('Deve ser maior que zero')
            .optional(),
        })
        .refine(
          data => {
            if (data.endInstallment && data.endInstallment < data.startInstallment) return false
            return true
          },
          {
            message: 'A parcela final não pode ser menor que a inicial',
            path: ['endInstallment'],
          },
        ),
    )
    .min(1, 'Selecione ao menos um membro'),
  category: z
    .string({ error: 'Selecione uma categoria' })
    .min(1, 'Selecione uma categoria')
    .refine(val => val !== null && val.length > 0, 'Selecione uma categoria'),
  purchaseDate: z.date({ error: 'Selecione a data da compra' }),
  installmentsCount: z
    .number({ error: 'Informe o número de parcelas' })
    .positive('Deve ser maior que zero'),
  billingDay: z.number().int().min(1, 'Mínimo 1').max(31, 'Máximo 31').optional(),
})

export type CreatePurchaseFormValues = z.infer<typeof CreatePurchaseFormSchema>

const defaultValues: Partial<CreatePurchaseFormValues> = {
  members: [],
  category: '',
  description: '',
  purchaseDate: undefined,
  installmentsCount: 1,
}

type UseCreatePurchaseFormOptions = {
  /** Called after the purchase is saved (e.g. to close the dialog). */
  onSuccess?: () => void
}

export function useCreatePurchaseForm({ onSuccess }: UseCreatePurchaseFormOptions = {}) {
  const { id: cardId } = useParams({ from: '/_app/credit-card/$id' })
  const { mutateAsync: createPurchaseFn, isPending } = useCreatePurchase(cardId)
  const {
    data: { members: membersStore },
  } = useMembers()
  const { mutateAsync: parsePurchaseFn, isPending: isParsing } = useParsePurchaseWithAI()

  const [calendarOpen, setCalendarOpen] = React.useState(false)
  const [installmentsEnabled, setInstallmentsEnabled] = React.useState(false)
  const [isRecurring, setIsRecurring] = React.useState(false)
  const [isLoan, setIsLoan] = React.useState(false)
  const [aiText, setAiText] = React.useState('')
  const [missingFields, setMissingFields] = React.useState<string[]>([])
  const [parsedFields, setParsedFields] = React.useState<ParsedPurchaseAI | null>(null)
  const [unknownMemberNames, setUnknownMemberNames] = React.useState<string[]>([])

  const form = useForm<CreatePurchaseFormValues>({
    resolver: zodResolver(CreatePurchaseFormSchema),
    defaultValues,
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
  const purchaseDate = form.watch('purchaseDate')

  React.useEffect(() => {
    if (purchaseDate) {
      form.setValue('billingDay', purchaseDate.getDate())
    }
  }, [purchaseDate, form])

  const currentMembersIds = fields.map(f => f.id)
  const selectedMembersForCombobox = membersStore.filter(m => currentMembersIds.includes(m.id))

  const totalAmountInCents = watchedMembers.reduce((sum, member) => {
    // Loans ignore per-member ranges: the payload is always installment × count.
    const start = isLoan ? 1 : member.startInstallment
    const end = isLoan ? installmentsCount : (member.endInstallment ?? installmentsCount)
    const installmentsInRange = Math.max(0, end - start + 1)
    const amountInCents = member.amount
      ? (formatValueToCents(member.amount) ?? 0) * installmentsInRange
      : 0
    return sum + amountInCents
  }, 0)

  function handleMembersChange(selected: Member[]) {
    // A loan belongs to a single member: keep only the most recent pick.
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

  function handleFillFromAi(parsed: ParsedPurchaseAI) {
    if (parsed.description && !form.getValues('description')) {
      form.setValue('description', parsed.description)
    }

    if (parsed.purchaseDate && !form.getValues('purchaseDate')) {
      const [year, month, day] = parsed.purchaseDate.split('-').map(Number)
      form.setValue('purchaseDate', new Date(year, month - 1, day))
    }

    if (parsed.category && !form.getValues('category')) {
      form.setValue('category', parsed.category)
    }

    if (parsed.installmentsCount && parsed.installmentsCount > 1) {
      setInstallmentsEnabled(true)
      form.setValue('installmentsCount', parsed.installmentsCount)
    }

    if (parsed.isRecurring) {
      handleSetIsRecurring(true)
    }

    if (parsed.members && parsed.members.length > 0) {
      const known = parsed.members.filter(pm => membersStore.some(m => m.id === pm.id))
      // A loan belongs to a single member.
      const validMembers = isLoan ? known.slice(0, 1) : known
      if (validMembers.length > 0) {
        replace(
          validMembers.map(pm => ({
            id: pm.id,
            name: pm.name,
            amount: pm.amount || '',
            startInstallment: pm.startInstallment ?? 1,
            endInstallment: pm.endInstallment ?? undefined,
          })),
        )
      }
    }
  }

  async function handleParsePurchase() {
    if (!aiText.trim()) return
    try {
      const result = await parsePurchaseFn({
        text: aiText,
        members: membersStore,
      })
      handleFillFromAi(result.parsed)
      setMissingFields(result.missing)
      setParsedFields(result.parsed)
      setUnknownMemberNames(result.unknownMemberNames)
    } catch (error) {
      const message = error instanceof Error ? error.message : ''
      if (
        message.includes('429') ||
        message.toLowerCase().includes('quota') ||
        message.toLowerCase().includes('limit')
      ) {
        toast.error('Limite de IA atingido, tente em instantes.')
      } else {
        toast.error('Serviço de IA indisponível, tente novamente.')
      }
    }
  }

  function resetAll() {
    form.reset(defaultValues)
    form.clearErrors(['category', 'members'])
    setInstallmentsEnabled(false)
    setIsRecurring(false)
    setIsLoan(false)
    setAiText('')
    setMissingFields([])
    setParsedFields(null)
    setUnknownMemberNames([])
  }

  function handleSetIsRecurring(value: boolean) {
    setIsRecurring(value)
    if (value) {
      setIsLoan(false)
      setInstallmentsEnabled(false)
      form.setValue('installmentsCount', 1)
    }
  }

  function handleSetInstallmentsEnabled(value: boolean) {
    // A loan is always installment-based; the toggle cannot be turned off while it is on.
    if (!value && isLoan) return
    setInstallmentsEnabled(value)
  }

  function handleSetIsLoan(value: boolean) {
    setIsLoan(value)
    if (!value) return
    setIsRecurring(false)
    setInstallmentsEnabled(true)
    // Loans are fixed per-installment values for one member over the whole term.
    const [first] = form.getValues('members')
    if (first) replace([{ ...first, startInstallment: 1, endInstallment: undefined }])
  }

  async function onSubmit({
    category,
    description,
    members,
    purchaseDate,
    installmentsCount,
    billingDay,
  }: CreatePurchaseFormValues) {
    try {
      await createPurchaseFn(
        buildPurchasePayload({
          cardId,
          description,
          category,
          purchaseDate,
          installmentsCount,
          members,
          kind: isLoan ? 'loan' : 'purchase',
          isRecurring,
          billingDay,
        }),
      )
    } catch {
      // The mutation's onError already shows the server message; keep the form as is.
      return
    }

    toast.success(isLoan ? 'Empréstimo adicionado.' : 'Despesa adicionada.')
    resetAll()
    onSuccess?.()
  }

  return {
    form,
    fields,
    isPending,
    onSubmit: form.handleSubmit(onSubmit),
    resetAll,

    calendar: {
      open: calendarOpen,
      setOpen: setCalendarOpen,
    },

    installments: {
      installmentsEnabled,
      setInstallmentsEnabled: handleSetInstallmentsEnabled,
      installmentsCount,
      totalAmountInCents,
    },

    members: {
      membersStore,
      selectedMembersForCombobox,
      handleMembersChange,
    },

    recurring: {
      isRecurring,
      setIsRecurring: handleSetIsRecurring,
    },

    loan: {
      isLoan,
      setIsLoan: handleSetIsLoan,
    },

    ai: {
      aiText,
      setAiText,
      isParsing,
      missingFields,
      parsedFields,
      unknownMemberNames,
      handleParsePurchase,
    },
  }
}
