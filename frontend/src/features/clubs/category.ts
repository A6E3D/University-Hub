// Owner: Muhammad Abeed Hassan. Category look shared by the clubs directory,
// the admin review queue and the "request a club" preview, so one category is
// the same colour everywhere.
import type { ClubCategory } from '@/features/clubs/types'

/** Banner/pill colour per category, so lists read at a glance instead of being
 * one flat colour. Deliberate exception to the design system's "colour =
 * meaning" rule: here colour only tells categories apart (they are labels, not
 * statuses). Red is left out because it means "high priority". Text on a brand
 * colour is always text-ink, so it stays readable in dark mode. */
export const CATEGORY_BANNER: Record<ClubCategory, string> = {
  Academic: 'bg-brand-yellow',
  Cultural: 'bg-brand-orange',
  Sports: 'bg-brand-mint',
  Arts: 'bg-brand-pink',
  Technology: 'bg-brand-lavender',
  Social: 'bg-brand-pink',
  Volunteer: 'bg-brand-mint',
  Other: 'bg-muted',
}

/** Up to two letters for a banner, e.g. "USST Rocket Club" -> "UR". */
export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('')
