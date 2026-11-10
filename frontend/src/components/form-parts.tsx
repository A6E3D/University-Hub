// Shared pieces of the neo-brutalist forms (event form, club request form):
// the coloured section heading, the inline field error and the error + counter
// line under a field. Extracted so the two forms look and behave the same.
import { cn } from '@/lib/utils'

export function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null
  return (
    <p id={id} role="alert" className="text-eyebrow text-destructive">
      {message}
    </p>
  )
}


/** Full-width heading that splits the long form into scannable groups. The
 * coloured pill follows the design system's colour-means-something rule
 * loosely: pink = the event itself, mint = when/where, yellow = details,
 * lavender = photo. Text on a brand colour is always text-ink (dark in both themes). */
const SECTION_TONE = {
  pink: 'bg-brand-pink',
  mint: 'bg-brand-mint',
  yellow: 'bg-brand-yellow',
  lavender: 'bg-brand-lavender',
} as const

export function Section({ tone, children }: { tone: keyof typeof SECTION_TONE; children: React.ReactNode }) {
  return (
    <div className="col-span-full mt-3 flex items-center gap-3 first:mt-0">
      <h2 className={cn('text-eyebrow rounded-full border-2 border-foreground px-3 py-1 text-[12px] text-ink', SECTION_TONE[tone])}>
        {children}
      </h2>
      <div className="h-0.5 flex-1 bg-foreground" aria-hidden="true" />
    </div>
  )
}

/** Error message on the left, "n/max" counter on the right, BELOW the field.
 * Decision: the counter used to sit in the label row, which made that row
 * taller than its neighbours' and pushed the input out of line with them. */
export function FieldFooter({
  id,
  error,
  length,
  max,
}: {
  id: string
  error?: string
  length?: number
  max?: number
}) {
  if (!error && length === undefined) return null
  return (
    <div className="flex items-start justify-between gap-3">
      <div>{error && <FieldError id={id} message={error} />}</div>
      {length !== undefined && max !== undefined && (
        <span className={cn('text-eyebrow ml-auto', length >= max ? 'text-destructive' : 'text-muted-foreground')}>
          {length}/{max}
        </span>
      )}
    </div>
  )
}

