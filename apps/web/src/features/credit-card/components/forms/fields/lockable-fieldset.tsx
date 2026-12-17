import type { ComponentProps } from 'react'

import { cn } from '@/lib/utils'

type LockableFieldsetProps = ComponentProps<'fieldset'> & {
  /** Locks every native control inside (inputs, buttons) and links them to the reason. */
  locked?: boolean
  /** Id of the visible text that explains the lock, read by screen readers. */
  reasonId?: string
}

/**
 * Wraps money fields of the edit form. A disabled `<fieldset>` disables its native
 * controls at once; non-native ones (Base UI Switch, Combobox) take `disabled` too.
 */
export function LockableFieldset({
  locked = false,
  reasonId,
  className,
  ...props
}: LockableFieldsetProps) {
  return (
    <fieldset
      disabled={locked}
      aria-describedby={locked ? reasonId : undefined}
      className={cn('min-w-0', className)}
      {...props}
    />
  )
}
