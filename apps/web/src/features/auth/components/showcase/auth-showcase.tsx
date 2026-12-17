import { Logo } from '@/components/brand/logo'
import { Badge } from '@/components/ui/badge'
import { FeatureList } from '@/features/auth/components/showcase/feature-list'
import { ShowcaseBackdrop } from '@/features/auth/components/showcase/showcase-backdrop'
import { cn } from '@/lib/utils'

// Module scope on purpose: calling `new Date()` during render is impure (react/purity).
const CURRENT_YEAR = new Date().getFullYear()

/** Product panel of the auth layout, built in code (no raster images). */
export function AuthShowcase({ className }: { className?: string }) {
  return (
    <aside
      aria-label="Sobre o acerto.app"
      className={cn(
        'relative flex-col justify-between gap-10 overflow-hidden border-r hero-surface px-10 pt-8 pb-10 xl:px-14',
        className,
      )}
    >
      <ShowcaseBackdrop />

      <span className="group/logo relative w-fit">
        <Logo />
      </span>

      <div className="relative max-w-xl space-y-8">
        <div className="space-y-5">
          <Badge variant="outline" className="h-auto gap-2 rounded-full bg-background/60 px-3 py-1">
            <span className="size-1.5 rounded-full bg-brand-cyan" aria-hidden />
            Controle financeiro descomplicado
          </Badge>

          <h2 className="text-4xl leading-[1.05] font-semibold tracking-tight text-balance xl:text-5xl">
            <span className="block">Seus cartões,</span>{' '}
            <span className="block text-brand-gradient">finalmente sob controle.</span>
          </h2>

          <p className="max-w-md text-base/relaxed text-muted-foreground">
            Acompanhe gastos, divida despesas com quem compartilha o cartão e nunca mais esqueça uma
            fatura.
          </p>
        </div>

        <FeatureList />
      </div>

      {/* min-h-9 + pb-10: same height and bottom offset as the form column footer, so both line up. */}
      <footer className="relative flex min-h-9 items-center justify-between text-xs text-muted-foreground">
        <span>{`© ${CURRENT_YEAR} acerto.app`}</span>
        <span className="flex gap-4">
          <span>Termos</span>
          <span>Privacidade</span>
        </span>
      </footer>
    </aside>
  )
}
