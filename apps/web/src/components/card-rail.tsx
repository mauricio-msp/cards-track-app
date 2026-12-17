import type { ReactNode } from 'react'

import { ScrollArea } from '@/components/ui/scroll-area'
import { cn } from '@/lib/utils'

/**
 * Horizontal, snap-scrolling rail of cards: edge to edge on mobile, inset from `sm`.
 *
 * Cards draw their border as an outer `ring` (box-shadow), which a scroll container
 * clips. The viewport therefore always keeps a gutter around the content (`py-1`,
 * and `px-1` from `lg`, where the page padding no longer applies) and the root pulls
 * it back with matching negative margins, so the rail stays aligned with the page.
 */
export function CardRail({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <ScrollArea
      className={cn('-mx-4 -my-1 sm:mx-0 lg:-mx-1', className)}
      viewportClassName="px-4 py-1 scroll-px-4 lg:px-1 lg:scroll-px-1 snap-x snap-mandatory lg:snap-none"
    >
      {children}
    </ScrollArea>
  )
}
