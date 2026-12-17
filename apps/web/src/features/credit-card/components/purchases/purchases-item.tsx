import type { LucideIcon } from 'lucide-react'
import {
  BadgePlus,
  CreditCard,
  Dot,
  History,
  Landmark,
  MoreVertical,
  RefreshCw,
  Trash2,
  Undo2,
  Zap,
} from 'lucide-react'
import React from 'react'
import type { z } from 'zod'

import { ActionAlertDialog } from '@/components/action-alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
  ContextMenuTrigger,
} from '@/components/ui/context-menu'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { HiddenValue } from '@/components/ui/hidden-value'
import { Progress } from '@/components/ui/progress'
import { Separator } from '@/components/ui/separator'
import type { GetCardPurchasesItem } from '@/features/credit-card/api/get-card-purchases'
import { UpdatePurchaseForm } from '@/features/credit-card/components/forms'
import { AnticipateDialog } from '@/features/credit-card/components/purchases/anticipate-dialog'
import { PurchaseActionsItems } from '@/features/credit-card/components/purchases/purchase-actions-items'
import { getRevertSummary } from '@/features/credit-card/lib/anticipation-revert'
import { cn, formatPrice } from '@/lib/utils'

type Purchase = z.infer<typeof GetCardPurchasesItem>

interface PurchasesItemProps {
  purchase: Purchase
  onAnticipate: (args: {
    purchaseMemberId: string
    anticipateCount: number
    paidAmount?: number
  }) => Promise<unknown>
  onRevertAnticipation: (args: { purchaseMemberId: string }) => Promise<unknown>
  onDelete: (purchaseMemberId: string) => Promise<unknown>
}

type StatusBadge = {
  show: boolean
  className: string
  icon: LucideIcon
  label: string
}

function PurchasesItemComponent({
  purchase,
  onAnticipate,
  onRevertAnticipation,
  onDelete,
}: PurchasesItemProps) {
  const [deleteOpen, setDeleteOpen] = React.useState(false)
  const [isDeleting, setIsDeleting] = React.useState(false)
  const [anticipateOpen, setAnticipateOpen] = React.useState(false)
  const [anticipatingCount, setAnticipaingCount] = React.useState(0)
  const [isAnticipating, setIsAnticipating] = React.useState(false)
  const [revertOpen, setRevertOpen] = React.useState(false)
  const [isReverting, setIsReverting] = React.useState(false)
  const [editOpen, setEditOpen] = React.useState(false)

  async function handleConfirmDelete() {
    setIsDeleting(true)
    try {
      await onDelete(purchase.purchaseMemberId)
      setDeleteOpen(false)
    } finally {
      setIsDeleting(false)
    }
  }

  async function handleConfirmAnticipate(paidAmount: number | undefined) {
    setIsAnticipating(true)
    try {
      await onAnticipate({
        purchaseMemberId: purchase.purchaseMemberId,
        anticipateCount: anticipatingCount,
        paidAmount,
      })
      setAnticipateOpen(false)
    } catch {
      // Failure is surfaced by the mutation's error toast; keep the dialog open.
    } finally {
      setIsAnticipating(false)
    }
  }

  async function handleConfirmRevert() {
    setIsReverting(true)
    try {
      await onRevertAnticipation({ purchaseMemberId: purchase.purchaseMemberId })
      setRevertOpen(false)
    } catch {
      // Blocked/failed revert is surfaced by the mutation's error toast; keep the dialog open.
    } finally {
      setIsReverting(false)
    }
  }

  function handleSelectAnticipate(count: number) {
    setAnticipaingCount(count)
    setAnticipateOpen(true)
  }

  // A menu item that opens a dialog defers the opening until the menu has fully closed:
  // the modal menu traps focus while mounted, so a dialog opened earlier cannot take
  // focus (it falls to <body>). On close we skip the menu's focus restore and open the
  // dialog, which then focuses its own content. Plain dismissals keep the default.
  const pendingDialogRef = React.useRef<(() => void) | null>(null)
  // Dialogs opened from the menu return focus here on close (the item that opened
  // them is gone). Null when the purchase is complete (no actions button rendered).
  const actionsButtonRef = React.useRef<HTMLButtonElement>(null)

  function openFromMenu(open: () => void) {
    pendingDialogRef.current = open
  }

  /** Menu final focus: opens the pending dialog instead of refocusing the trigger. */
  function handleMenuFinalFocus() {
    const open = pendingDialogRef.current
    if (!open) return true
    pendingDialogRef.current = null
    open()
    return false
  }

  const menuActions = {
    onEdit: () => openFromMenu(() => setEditOpen(true)),
    onSelectAnticipate: (count: number) => openFromMenu(() => handleSelectAnticipate(count)),
    onRevertAnticipation: () => openFromMenu(() => setRevertOpen(true)),
    onDelete: () => openFromMenu(() => setDeleteOpen(true)),
  }

  const isAnticipated = !!purchase.anticipatedAt && (purchase.anticipatedInstallmentsCount ?? 0) > 0

  // A fully anticipated purchase has nothing left to bill but must keep its actions
  // (e.g. "Desfazer antecipação") while the anticipation is still revertible.
  const isComplete = purchase.remainingInstallments === 0 && !isAnticipated

  const progress = (purchase.elapsedInstallments * 100) / purchase.installmentsCount

  const hasRemainingAfterAnticipation = isAnticipated && purchase.remainingInstallments > 0

  const isNewPurchase =
    !isAnticipated && purchase.installmentsCount > 1 && purchase.elapsedInstallments === 1

  const isLastPayment = isComplete && !isAnticipated && !purchase.subscriptionId

  const totalMembersAmount = purchase.members.reduce(
    (sum: number, member) => sum + member.installmentAmount / 100,
    0,
  )

  // Cents, to match the API's anticipation amounts exactly.
  const perInstallmentCents = purchase.members.reduce(
    (sum: number, member) => sum + member.perInstallmentAmount,
    0,
  )

  const fullPurchaseTotal = purchase.members.reduce(
    (sum: number, member) => sum + member.totalOwed / 100,
    0,
  )

  const revertSummary = getRevertSummary(purchase)

  const statusBadges: StatusBadge[] = [
    {
      show: purchase.kind === 'loan',
      icon: Landmark,
      label: 'Empréstimo',
      className:
        'gap-1 text-violet-600 bg-violet-100 dark:bg-violet-950/20 dark:text-violet-400 border border-violet-400',
    },
    {
      show: isAnticipated,
      icon: Zap,
      label: hasRemainingAfterAnticipation ? 'Parcial' : 'Antecipado',
      className:
        'gap-1 text-amber-600 bg-amber-100 dark:bg-amber-950/20 dark:text-amber-400 border border-amber-400',
    },
    {
      show: !!purchase.subscriptionId,
      icon: RefreshCw,
      label: 'Recorrente',
      className:
        'gap-1 text-blue-600 bg-blue-100 dark:bg-blue-950/20 dark:text-blue-400 border border-blue-400',
    },
    {
      show: isNewPurchase,
      icon: BadgePlus,
      label: 'Nova',
      className:
        'gap-1 text-green-600 bg-green-100 dark:bg-green-950/20 dark:text-green-400 border border-green-400',
    },
    {
      show: isLastPayment,
      icon: History,
      label: 'Último',
      className:
        'gap-1 text-red-600 bg-red-100 dark:bg-red-950/20 dark:text-red-400 border border-red-400',
    },
  ]

  return (
    <>
      <ContextMenu disabled={isComplete}>
        <ContextMenuTrigger
          data-complete={isComplete}
          className={cn(
            'relative group py-4 bg-muted/30 rounded-xl border flex flex-wrap gap-x-4 gap-y-2 px-2 pr-12',
            'sm:flex-nowrap sm:gap-4 sm:rounded-none sm:border-0 sm:bg-transparent sm:not-last:border-b sm:rounded-t-lg',
            'data-[complete=true]:cursor-default data-[complete=false]:cursor-context-menu',
          )}
        >
          {!isComplete && (
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button
                    ref={actionsButtonRef}
                    variant="ghost"
                    size="icon"
                    aria-label="Ações da despesa"
                    className="absolute top-2 right-2 z-10 size-8 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 focus-visible:opacity-100"
                  />
                }
              >
                <MoreVertical className="size-4" />
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className="min-w-60"
                finalFocus={handleMenuFinalFocus}
              >
                <PurchaseActionsItems
                  components={{
                    Group: DropdownMenuGroup,
                    Item: DropdownMenuItem,
                    Sub: DropdownMenuSub,
                    SubTrigger: DropdownMenuSubTrigger,
                    SubContent: DropdownMenuSubContent,
                    Separator: DropdownMenuSeparator,
                  }}
                  purchase={purchase}
                  isComplete={isComplete}
                  isAnticipated={isAnticipated}
                  {...menuActions}
                />
              </DropdownMenuContent>
            </DropdownMenu>
          )}

          <div className="size-10 bg-muted/50 rounded-lg grid place-items-center shrink-0">
            <CreditCard className="size-4 text-muted-foreground" />
          </div>

          <div className="flex flex-col flex-1 min-w-0">
            {/* Badges wrap below the title on narrow screens so the description stays legible. */}
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 sm:flex-nowrap">
              <p className="text-lg text-primary truncate max-w-full">{purchase.description}</p>
              {statusBadges
                .filter(b => b.show)
                .map(({ className, icon: Icon, label }) => (
                  <Badge key={label} variant="outline" className={className}>
                    <Icon className="size-3" />
                    {label}
                  </Badge>
                ))}
            </div>

            <div className="text-sm text-muted-foreground flex items-center flex-wrap gap-0.5">
              <span>
                {new Date(purchase.purchaseDate).toLocaleDateString('pt-BR', { timeZone: 'UTC' })}
              </span>

              <Dot />

              <Badge variant="secondary">{purchase.category}</Badge>

              {purchase.installmentsCount > 1 && (
                <>
                  <Dot />
                  <span>
                    {isAnticipated
                      ? `${purchase.anticipatedInstallmentsCount}x consolidadas ${hasRemainingAfterAnticipation ? `· ${purchase.remainingInstallments} restante(s)` : ''}`
                      : `${purchase.elapsedInstallments}/${purchase.installmentsCount}x`}
                  </span>
                </>
              )}
            </div>

            {purchase.installmentsCount > 1 && (
              <div className="flex items-center gap-2 mt-1">
                {isAnticipated ? (
                  <div className="h-1 w-24 rounded-full bg-amber-200 dark:bg-amber-900 overflow-hidden">
                    <div
                      className="h-full bg-amber-500 dark:bg-amber-400"
                      style={{
                        width: hasRemainingAfterAnticipation
                          ? `${((purchase.anticipatedInstallmentsCount ?? 0) * 100) / purchase.installmentsCount}%`
                          : '100%',
                      }}
                    />
                  </div>
                ) : (
                  <Progress className="h-1 w-24" value={progress} />
                )}
                <span className="text-xs text-muted-foreground">
                  {isAnticipated
                    ? hasRemainingAfterAnticipation
                      ? `${purchase.anticipatedInstallmentsCount}x antecipadas`
                      : 'Parcelas consolidadas'
                    : purchase.remainingInstallments > 0
                      ? `Falta(m) ${purchase.remainingInstallments} parcela(s)`
                      : 'Última parcela'}
                </span>
                {isAnticipated && purchase.anticipationDiscount > 0 && (
                  <span className="text-xs text-muted-foreground">
                    · Antecipado com desconto de{' '}
                    <HiddenValue placeholder="****">
                      {formatPrice(purchase.anticipationDiscount / 100)}
                    </HiddenValue>
                  </span>
                )}
              </div>
            )}
          </div>

          <Separator className="sm:hidden" />

          <div className="w-full flex justify-between items-start sm:items-end sm:w-auto sm:ml-auto sm:flex-col sm:text-right sm:shrink-0">
            <div className="text-xs text-muted-foreground flex flex-col sm:order-last">
              {purchase.members.length > 1
                ? purchase.members.map(member => (
                    <span key={member.name}>
                      {member.name} (
                      <HiddenValue placeholder="****">
                        {formatPrice(member.installmentAmount / 100)}
                      </HiddenValue>
                      )
                    </span>
                  ))
                : purchase.members[0].name}
            </div>
            <div className="flex flex-col items-end sm:order-first">
              <HiddenValue className="w-24 h-7 mb-0.5">
                <p className="text-lg font-semibold">{formatPrice(totalMembersAmount)}</p>
              </HiddenValue>
              <span className="text-xs text-muted-foreground">
                Total:{' '}
                <HiddenValue placeholder="****">{formatPrice(fullPurchaseTotal)}</HiddenValue>
              </span>
            </div>
          </div>
        </ContextMenuTrigger>

        <ContextMenuContent className="min-w-60" finalFocus={handleMenuFinalFocus}>
          <PurchaseActionsItems
            components={{
              Group: ContextMenuGroup,
              Item: ContextMenuItem,
              Sub: ContextMenuSub,
              SubTrigger: ContextMenuSubTrigger,
              SubContent: ContextMenuSubContent,
              Separator: ContextMenuSeparator,
            }}
            purchase={purchase}
            isComplete={isComplete}
            isAnticipated={isAnticipated}
            {...menuActions}
          />
        </ContextMenuContent>
      </ContextMenu>

      <ActionAlertDialog
        returnFocusRef={actionsButtonRef}
        open={deleteOpen}
        icon={<Trash2 />}
        title="Excluir despesa?"
        intent="destructive"
        isLoading={isDeleting}
        content={
          <div className="space-y-2">
            <p>Esta ação removerá</p>
            <div className="rounded-md border bg-muted/50 px-3 py-2 text-sm text-foreground">
              <p className="font-medium">{purchase.description}</p>
              <p className="text-xs text-muted-foreground">
                {purchase.members.map(m => m.name).join(', ')} · {formatPrice(fullPurchaseTotal)}
              </p>
            </div>
            <p>e todas as parcelas associadas permanentemente. Ela não pode ser desfeita.</p>
          </div>
        }
        actionLabel="Excluir"
        onConfirm={handleConfirmDelete}
        onOpenChange={setDeleteOpen}
      />

      <AnticipateDialog
        returnFocusRef={actionsButtonRef}
        open={anticipateOpen}
        onOpenChange={setAnticipateOpen}
        description={purchase.description}
        installments={anticipatingCount}
        fullAmount={perInstallmentCents * anticipatingCount}
        isLoading={isAnticipating}
        onConfirm={handleConfirmAnticipate}
      />

      <ActionAlertDialog
        returnFocusRef={actionsButtonRef}
        open={revertOpen}
        icon={<Undo2 />}
        title="Desfazer antecipação?"
        intent="warning"
        isLoading={isReverting}
        content={
          <div className="space-y-2">
            <div className="rounded-md border bg-muted/50 px-3 py-2 text-sm text-foreground">
              <p className="font-medium">{purchase.description}</p>
              <p className="text-xs text-muted-foreground">
                {revertSummary.count}x parcela(s) · {formatPrice(revertSummary.amount)}
              </p>
            </div>
            <p>
              As parcelas antecipadas voltarão para as faturas de origem e sairão da fatura atual.
            </p>
          </div>
        }
        actionLabel="Desfazer"
        onConfirm={() => handleConfirmRevert()}
        onOpenChange={setRevertOpen}
      />

      <UpdatePurchaseForm purchase={purchase} open={editOpen} onOpenChange={setEditOpen} />
    </>
  )
}

export const PurchasesItem = React.memo(PurchasesItemComponent)
