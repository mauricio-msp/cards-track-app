import { useId } from 'react'

import { cn } from '@/lib/utils'

type LogoMarkProps = {
  className?: string
  /** Accessible name. Omit when the mark sits next to the wordmark (it is then decorative). */
  title?: string
}

/**
 * acerto.app mark: a card riding an arc (the "track") on a cyan-to-violet tile.
 * Hovering the closest `group/logo` ancestor straightens the card and lifts the arc.
 */
export function LogoMark({ className, title }: LogoMarkProps) {
  // Gradient ids must be unique per instance (sidebar + auth panel render several marks)
  // and safe inside `url(#...)`, so strip the characters React adds to useId values.
  const uid = useId().replace(/[^\w-]/g, '')
  const ids = { tile: `${uid}-tile`, glow: `${uid}-glow`, card: `${uid}-card` }

  return (
    <svg
      viewBox="0 0 32 32"
      className={cn('size-8 shrink-0', className)}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
    >
      {title && <title>{title}</title>}
      <defs>
        <linearGradient id={ids.tile} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#57CCFF" />
          <stop offset="1" stopColor="#AF48FF" />
        </linearGradient>
        <radialGradient id={ids.glow} cx="1" cy="1" r="0.75">
          <stop offset="0" stopColor="#FFD0D0" stopOpacity="0.9" />
          <stop offset="1" stopColor="#FFD0D0" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={ids.card} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFF3E6" />
          <stop offset="0.6" stopColor="#FFD0D0" />
          <stop offset="1" stopColor="#F2B8FF" />
        </linearGradient>
      </defs>

      <rect width="32" height="32" rx="8" fill={`url(#${ids.tile})`} />
      <rect width="32" height="32" rx="8" fill={`url(#${ids.glow})`} />

      <path
        d="M7 22a10 10 0 0 0 18 0"
        fill="none"
        stroke="#FFF3E6"
        strokeWidth="2.4"
        strokeLinecap="round"
        opacity="0.65"
        className="transition-transform duration-300 ease-out group-hover/logo:-translate-y-px motion-reduce:transition-none"
      />

      <g className="origin-center -rotate-14 transition-transform duration-300 ease-out [transform-box:fill-box] group-hover/logo:rotate-0 motion-reduce:transition-none">
        <rect x="8" y="9" width="16" height="11" rx="2.5" fill={`url(#${ids.card})`} />
        <rect x="8" y="12" width="16" height="2.2" fill="#B047FF" opacity="0.55" />
        <rect x="10.5" y="16" width="4" height="1.8" rx="0.9" fill="#57CCFF" opacity="0.6" />
      </g>
    </svg>
  )
}
