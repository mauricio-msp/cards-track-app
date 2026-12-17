/**
 * Decorative depth for the auth panel: a fine grid in the theme's border color that fades out
 * from the top-left, plus a faint highlight. Uses only existing theme tokens.
 */
export function ShowcaseBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      <div className="absolute inset-0 bg-[linear-gradient(to_right,var(--border)_1px,transparent_1px),linear-gradient(to_bottom,var(--border)_1px,transparent_1px)] [mask-image:radial-gradient(ellipse_75%_65%_at_25%_20%,black,transparent)] bg-size-[56px_56px]" />
      <div className="absolute -top-1/4 -left-1/4 size-3/4 rounded-full bg-brand-cyan/10 blur-3xl" />
    </div>
  )
}
