import { zodResolver } from '@hookform/resolvers/zod'
import { Loader, Save } from 'lucide-react'
import { type ReactElement, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { z } from 'zod'

import { Button } from '@/components/ui/button'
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
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { InputGroup, InputGroupInput } from '@/components/ui/input-group'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { FixedExpenseSummary } from '@/features/fixed-expenses/api/schemas'
import { useUpdateFixedExpense } from '@/features/fixed-expenses/hooks/use-fixed-expense-mutations'
import { useMembers } from '@/features/member/hooks'

const EditFixedExpenseSchema = z.object({
  name: z.string().trim().min(1, 'Nome é obrigatório').max(120, 'Nome muito longo'),
  memberId: z.string().min(1, 'Selecione o membro'),
})

type EditFixedExpenseValues = z.infer<typeof EditFixedExpenseSchema>

export function EditFixedExpenseDialog({
  expense,
  children,
}: {
  expense: FixedExpenseSummary
  children: ReactElement
}) {
  const [open, setOpen] = useState(false)
  const {
    data: { members },
  } = useMembers()
  const { mutateAsync, isPending } = useUpdateFixedExpense()
  const defaultValues = { name: expense.name, memberId: expense.memberId }
  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<EditFixedExpenseValues>({
    resolver: zodResolver(EditFixedExpenseSchema),
    values: defaultValues,
  })

  const onSubmit = handleSubmit(async values => {
    await mutateAsync({ id: expense.id, ...values })
    setOpen(false)
  })

  return (
    <Dialog
      onOpenChangeComplete={open => !open && reset(defaultValues)}
      open={open}
      onOpenChange={setOpen}
    >
      <DialogTrigger render={children} />
      <DialogContent className="sm:max-w-sm">
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>Editar despesa fixa</DialogTitle>
            <DialogDescription>
              Parcelas, vencimento e data de início não podem ser alterados.
            </DialogDescription>
          </DialogHeader>

          <FieldGroup>
            <Field data-invalid={!!errors.name} className="gap-1">
              <FieldLabel htmlFor="edit-fixed-expense-name">Nome</FieldLabel>
              <InputGroup>
                <InputGroupInput
                  id="edit-fixed-expense-name"
                  disabled={isPending}
                  aria-invalid={!!errors.name}
                  {...register('name')}
                />
              </InputGroup>
              {errors.name && <FieldError>{errors.name.message}</FieldError>}
            </Field>

            <Field data-invalid={!!errors.memberId} className="gap-1">
              <FieldLabel>Membro</FieldLabel>
              <Controller
                name="memberId"
                control={control}
                render={({ field }) => (
                  <Select
                    items={members.map(member => ({ value: member.id, label: member.name }))}
                    disabled={isPending}
                    value={field.value || null}
                    onValueChange={value => field.onChange(value ?? '')}
                  >
                    <SelectTrigger aria-invalid={!!errors.memberId} aria-label="Membro">
                      <SelectValue placeholder="Selecione o membro" />
                    </SelectTrigger>
                    <SelectContent alignItemWithTrigger={false}>
                      <SelectGroup>
                        {members.map(member => (
                          <SelectItem key={member.id} value={member.id}>
                            {member.name}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                )}
              />
              {errors.memberId && <FieldError>{errors.memberId.message}</FieldError>}
            </Field>
          </FieldGroup>

          <DialogFooter>
            <DialogClose render={<Button type="button" variant="outline" disabled={isPending} />}>
              Cancelar
            </DialogClose>
            <Button type="submit" disabled={isPending}>
              {isPending ? <Loader className="size-4 animate-spin" /> : <Save className="size-4" />}
              Salvar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
