import type { ForwardRefExoticComponent, RefAttributes } from 'react'
import { useEffect, useRef } from 'react'

import { cn } from '@/lib/utils'

/** The imperative handle every lucide-animated icon exposes. */
export interface AnimatedIconHandle {
  startAnimation: () => void
  stopAnimation: () => void
}

export type AnimatedIcon = ForwardRefExoticComponent<
  { size?: number; className?: string } & RefAttributes<AnimatedIconHandle>
>

/** Pause between two runs, while the icon goes back to its rest pose. */
const RESET_MS = 200

/**
 * Plays a lucide-animated icon on a loop while the pointer is over its trigger:
 * the closest ancestor marked with `data-icon-trigger`, or the icon itself.
 * Each run lasts `period` ms, then the icon resets and plays again until the
 * pointer leaves. Respects prefers-reduced-motion.
 */
export function LoopIcon({
  icon: Icon,
  size = 16,
  period = 1400,
  className,
}: {
  icon: AnimatedIcon
  size?: number
  period?: number
  className?: string
}) {
  const hostRef = useRef<HTMLSpanElement>(null)
  const iconRef = useRef<AnimatedIconHandle>(null)

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    const trigger = host.closest<HTMLElement>('[data-icon-trigger]') ?? host
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let timer: ReturnType<typeof setTimeout> | undefined

    const run = () => {
      iconRef.current?.startAnimation()
      timer = setTimeout(() => {
        iconRef.current?.stopAnimation()
        timer = setTimeout(run, RESET_MS)
      }, period)
    }
    const enter = () => {
      if (reduceMotion.matches) return
      clearTimeout(timer)
      run()
    }
    const leave = () => {
      clearTimeout(timer)
      timer = undefined
      iconRef.current?.stopAnimation()
    }

    trigger.addEventListener('pointerenter', enter)
    trigger.addEventListener('pointerleave', leave)
    return () => {
      trigger.removeEventListener('pointerenter', enter)
      trigger.removeEventListener('pointerleave', leave)
      clearTimeout(timer)
    }
  }, [period])

  return (
    <span ref={hostRef} aria-hidden className={cn('inline-flex shrink-0', className)}>
      <Icon ref={iconRef} size={size} />
    </span>
  )
}
