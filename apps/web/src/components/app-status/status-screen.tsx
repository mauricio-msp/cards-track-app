import type { ReactNode } from 'react'

import { Logo } from '@/components/brand/logo'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import { cn } from '@/lib/utils'

/**
 * Full-screen shell shared by the app status screens (error, server unavailable, not found,
 * loading): brand background, logo on top and a centered message. Actions go in `children`.
 */
export function StatusScreen({
  icon,
  eyebrow,
  title,
  description,
  role,
  children,
  className,
}: {
  icon: ReactNode
  eyebrow?: string
  title: string
  description: ReactNode
  role?: 'alert' | 'status'
  children?: ReactNode
  className?: string
}) {
  return (
    <main className={cn('flex min-h-dvh flex-col hero-surface px-6 py-8 md:px-10', className)}>
      <Logo />

      <Empty role={role} className="flex-1">
        <EmptyHeader className="max-w-md">
          <EmptyMedia variant="icon" className="size-12 rounded-xl border icon-tile [&_svg]:size-6">
            {icon}
          </EmptyMedia>
          {eyebrow && (
            <p className="text-xs font-semibold tracking-widest text-primary uppercase">
              {eyebrow}
            </p>
          )}
          <EmptyTitle className="text-2xl font-semibold tracking-tight">{title}</EmptyTitle>
          <EmptyDescription className="text-base/relaxed">{description}</EmptyDescription>
        </EmptyHeader>
        {children && <EmptyContent className="max-w-md">{children}</EmptyContent>}
      </Empty>
    </main>
  )
}
