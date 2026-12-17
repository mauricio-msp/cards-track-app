import { showcaseFeatures } from '@/features/auth/components/showcase/showcase-features'
import { cn } from '@/lib/utils'

/** Staggered entrance; `motion-safe` keeps the list static for reduced-motion users. */
const ENTRANCE_BASE_DELAY_MS = 150
const ENTRANCE_STEP_MS = 50

export function FeatureList() {
  return (
    <ul className="grid gap-3">
      {showcaseFeatures.map(({ icon: Icon, title, description, iconClassName }, index) => (
        <li
          key={title}
          style={{ animationDelay: `${ENTRANCE_BASE_DELAY_MS + index * ENTRANCE_STEP_MS}ms` }}
          className="flex items-center gap-4 rounded-xl border bg-card/80 px-5 py-3 fill-mode-both motion-safe:animate-in motion-safe:duration-400 motion-safe:fade-in motion-safe:slide-in-from-bottom-2"
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg border icon-tile">
            <Icon className={cn('size-5', iconClassName)} aria-hidden />
          </span>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold">{title}</h3>
            <p className="text-sm text-muted-foreground">{description}</p>
          </div>
        </li>
      ))}
    </ul>
  )
}
