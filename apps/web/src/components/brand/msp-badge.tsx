import { cn } from '@/lib/utils'

/*
 * </msp> badge: a pill with shiny text. Base text is --muted-foreground; the shine band is the
 * logo gradient (--brand-cyan -> --brand-violet -> --brand-pink), so it follows the active theme.
 * The shine loops forever; reduced motion keeps the plain text.
 */
const CSS = `
.msp-shine {
  --msp-shine-width: 140px;
  /* solid text color underneath, the brand band on top; both clipped to the glyphs */
  color: transparent;
  background:
    linear-gradient(
        90deg,
        transparent,
        var(--brand-cyan) 30%,
        var(--brand-violet) 55%,
        var(--brand-pink) 75%,
        transparent
      )
      calc(-100% - var(--msp-shine-width)) 0 / var(--msp-shine-width) 100% no-repeat,
    var(--muted-foreground);
  background-clip: text;
  -webkit-background-clip: text;
  animation: msp-shine 3s cubic-bezier(0.45, 0, 0.55, 1) infinite;
}
@keyframes msp-shine {
  from { background-position: calc(-100% - var(--msp-shine-width)) 0, 0 0; }
  to { background-position: calc(100% + var(--msp-shine-width)) 0, 0 0; }
}
@media (prefers-reduced-motion: reduce) {
  .msp-shine { animation: none !important; }
}
`

export function MspBadge({ href, className }: { href: string; className?: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      aria-label="Desenvolvido por Maurício de Souza Porfírio"
      className={cn(
        'inline-flex items-center rounded-full border bg-muted/50 px-4 py-1.5 text-sm transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
        className,
      )}
    >
      <style href="msp-badge" precedence="default">
        {CSS}
      </style>
      <span className="msp-shine inline-flex items-center gap-1.5">
        <span>desenvolvido por</span>
        <span className="font-mono font-semibold">&lt;/msp&gt;</span>
      </span>
    </a>
  )
}
