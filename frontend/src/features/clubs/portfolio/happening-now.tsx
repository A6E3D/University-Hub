// Owner: Muhammad Abeed Hassan.

/** Mint "Happening now" pill with a gently pulsing dot (Abeed, 2026-11-25).
 * Mint = "live now" in the design system. Only the dot pulses, not the text,
 * so it draws the eye without being hard to read. The pulse turns off for
 * people who ask their system for reduced motion. Used on the club page and
 * the profile page. */
export function HappeningNow() {
  return (
    <span className="inline-flex items-center gap-2 rounded-full border-2 border-foreground bg-brand-mint px-3 py-1 text-xs font-semibold text-ink uppercase shadow-hard-sm">
      <span className="relative flex size-2.5" aria-hidden="true">
        <span className="absolute inline-flex size-full animate-ping rounded-full bg-ink/60 motion-reduce:animate-none" />
        <span className="relative inline-flex size-2.5 rounded-full bg-ink" />
      </span>
      Happening now
    </span>
  )
}
