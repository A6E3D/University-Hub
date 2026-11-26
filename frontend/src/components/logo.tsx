import { cn } from '@/lib/utils'

/**
 * The "smiling H" mark (Abeed, 2026-11-26).
 *
 * Why this shape: the U of "University" IS the crossbar of the H in "Hub" -
 * two letters, one shape - and the curve reads as a smile, which fits a
 * friendly student app. Picked over 5 other U+H ideas because it stays
 * readable at favicon size (20px); busier marks smeared at that size.
 *
 * Drawn as inline SVG (no image file) so it is crisp at any size and uses
 * the theme colours. The yellow tile + ink strokes stay the same in dark
 * mode on purpose: a logo should look identical everywhere.
 * public/favicon.svg is the same drawing with the colours written out.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className={cn('size-9 shrink-0', className)}>
      <rect x="3" y="3" width="58" height="58" rx="14" strokeWidth="4" className="fill-brand-yellow stroke-ink" />
      <g fill="none" strokeWidth="7" strokeLinecap="round" className="stroke-ink">
        {/* The two legs of the H ... */}
        <path d="M16 12 V52 M48 12 V52" />
        {/* ... joined by a U instead of a straight bar. */}
        <path d="M16 22 C16 46 48 46 48 22" />
      </g>
    </svg>
  )
}

/**
 * Mark + Anton wordmark. `compact` shows the mark only; `size="sm"` is the
 * smaller version used inside the floating nav pill.
 */
export function Logo({ compact = false, size = 'md' }: { compact?: boolean; size?: 'sm' | 'md' }) {
  return (
    <span className="flex items-center gap-2">
      <LogoMark className={size === 'sm' ? 'size-8' : 'size-9'} />
      {!compact && (
        <span className={cn('text-display whitespace-nowrap', size === 'sm' ? 'text-[21px]' : 'text-[26px]')}>
          University Hub
        </span>
      )}
    </span>
  )
}
