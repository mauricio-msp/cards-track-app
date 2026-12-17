import { LogoMark } from '@/components/brand/logo-mark'
import { cn } from '@/lib/utils'

const sizes = {
  sm: { mark: 'size-6', text: 'text-base' },
  md: { mark: 'size-8', text: 'text-xl' },
} as const

type LogoProps = {
  className?: string
  size?: keyof typeof sizes
}

/** Mark + "acerto.app" wordmark. Add `group/logo` to the interactive parent to animate the mark. */
export function Logo({ className, size = 'md' }: LogoProps) {
  return (
    <span className={cn('flex items-center gap-2 font-semibold tracking-tight', className)}>
      <LogoMark className={sizes[size].mark} />
      <span className={sizes[size].text}>
        acerto<span className="text-primary">.app</span>
      </span>
    </span>
  )
}
