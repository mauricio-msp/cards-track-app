import type { ReactNode } from 'react'

import { type AnimatedIcon, LoopIcon } from '@/components/icons/loop-icon'
import { cn } from '@/lib/utils'

/**
 * Header of a top-level page (one reached from the sidebar menu): icon + title +
 * description + actions. The icon is the same one the menu shows for the page and
 * plays while the pointer is over the header. Detail pages (card, member, fixed
 * expense) carry their own identity and don't use the icon.
 */
function Root({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div data-icon-trigger className={cn('flex flex-wrap items-center gap-x-3 gap-y-1', className)}>
      {children}
    </div>
  )
}

function Icon({
  icon,
  period,
  className,
}: {
  icon: AnimatedIcon
  period?: number
  className?: string
}) {
  return (
    <span
      className={cn(
        'flex size-9 shrink-0 items-center justify-center rounded-lg icon-tile',
        className,
      )}
    >
      <LoopIcon icon={icon} period={period} size={20} />
    </span>
  )
}

function Title({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <h1 className={cn('flex-1 text-2xl font-semibold tracking-tight', className)}>{children}</h1>
  )
}

function Description({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p className={cn('order-last basis-full text-sm text-muted-foreground', className)}>
      {children}
    </p>
  )
}

function Action({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('flex shrink-0 items-center gap-2', className)}>{children}</div>
}

export const PageHeader = Object.assign(Root, { Icon, Title, Description, Action })
