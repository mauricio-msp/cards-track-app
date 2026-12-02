import type { DialogRootChangeEventDetails } from '@base-ui/react/dialog'
import { Loader, PlusCircle } from 'lucide-react'
import { type ReactElement, useState } from 'react'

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

import { PurchaseFormFields } from '@/features/credit-card/components/forms/purchase-form-fields'
import { useCreatePurchaseForm } from '@/features/credit-card/hooks'

// Esc pressed inside a control whose popup is open (e.g. the members combobox) must
// close only that popup - not the whole dialog, which would discard the form.
/** Escape on a field whose popup is open (combobox, select) closes the popup, not the dialog. */
function isEscapeFromOpenPopup(details: DialogRootChangeEventDetails) {
  if (details.reason !== 'escape-key') return false
  const target = details.event.target
  return target instanceof HTMLElement && target.getAttribute('aria-expanded') === 'true'
}

export function CreatePurchaseForm({ children }: { children: ReactElement }) {
  const [open, setOpen] = useState(false)
  const {
    form,
    fields,
    isPending,
    onSubmit,
    resetAll,
    calendar,
    installments,
    members,
    recurring,
    loan,
    ai,
  } = useCreatePurchaseForm({ onSuccess: () => setOpen(false) })

  const {
    control,
    register,
    formState: { errors },
  } = form

  return (
    <Dialog
      open={open}
      onOpenChange={(next, details) => {
        if (!next && isEscapeFromOpenPopup(details)) {
          details.cancel()
          return
        }
        setOpen(next)
      }}
      onOpenChangeComplete={next => !next && resetAll()}
    >
      <DialogTrigger render={children} />

      <DialogContent className="sm:max-w-2xl gap-0">
        <DialogHeader className="pb-2">
          <DialogTitle>Adicionar despesa</DialogTitle>
          <DialogDescription>
            Registre uma nova compra e associe ao cartão de crédito.
          </DialogDescription>
        </DialogHeader>

        <form id="form-purchase" onSubmit={onSubmit} className="flex flex-col justify-end flex-1">
          <PurchaseFormFields
            ai={ai}
            form={{ control, register, errors, fields, isPending }}
            members={members}
            calendar={calendar}
            recurring={recurring}
            loan={loan}
            installments={installments}
          />
        </form>

        <DialogFooter>
          <DialogClose render={<Button disabled={isPending} variant="outline" />}>
            Cancelar
          </DialogClose>
          <Button
            type="submit"
            form="form-purchase"
            className="cursor-pointer"
            disabled={isPending}
          >
            {isPending ? (
              <Loader className="size-4 animate-spin" />
            ) : (
              <PlusCircle className="size-4" />
            )}
            {isPending ? 'Salvando...' : 'Adicionar despesa'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
