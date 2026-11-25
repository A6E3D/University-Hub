// Owner: Muhammad Abeed Hassan. Top of the club page: cover, logo, name,
// category, counts, and the one main action (Follow, or Edit page for execs).
//
// Executives get Facebook-style shortcuts that are always there (no edit mode
// to switch on): "Edit cover photo" on the cover, a camera on the logo, and
// "Edit page" for the full Edit page window.
import { Camera, Pencil } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ClubCover, ClubLogo } from '@/features/clubs/portfolio/cover'
import type { EditView } from '@/features/clubs/portfolio/edit-page-dialog'
import { FollowButton } from '@/features/clubs/portfolio/follow-button'
import type { ClubPortfolioWithMembership, FollowResult } from '@/features/clubs/portfolio/types'

export function ClubHero({
  club,
  onFollowChange,
  onEdit,
}: {
  club: ClubPortfolioWithMembership
  onFollowChange: (result: FollowResult) => void
  onEdit: (view: EditView) => void
}) {
  return (
    <header className="overflow-hidden rounded-xl border-2 border-foreground bg-card shadow-hard-lg">
      <div className="relative">
        {/* Larger cover (Abeed, 2026-11-25): it's the first thing people see,
            so it gets real height on bigger screens, like a Facebook cover. */}
        <ClubCover club={club} className="h-48 border-b-2 border-foreground sm:h-72 lg:h-96" />
        {club.can_edit && (
          <Button size="sm" variant="outline" className="absolute right-3 bottom-3" onClick={() => onEdit('cover')}>
            <Camera aria-hidden="true" />
            Edit cover photo
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-end gap-4 px-4 pb-5 sm:px-6">
        {/* Negative margin pulls the logo up over the cover, like a profile
            picture on Facebook/Instagram. */}
        <div className="relative -mt-14 sm:-mt-20">
          <ClubLogo club={club} className="size-28 text-5xl sm:size-40 sm:text-6xl" />
          {club.can_edit && (
            <button
              type="button"
              onClick={() => onEdit('logo')}
              aria-label="Change logo"
              className="absolute right-0 bottom-0 flex size-9 items-center justify-center rounded-full border-2 border-foreground bg-card hover:bg-brand-yellow hover:text-ink"
            >
              <Camera aria-hidden="true" className="size-4" />
            </button>
          )}
        </div>

        <div className="min-w-0 flex-1 pt-3">
          <h1 className="text-display text-[clamp(36px,5vw,64px)] leading-[0.92] text-pretty">{club.name}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2">
            <Badge variant="lavender">{club.category}</Badge>
            {/* Counts styled like Instagram's profile stats: a big bold number
                with a small label, so they read at a glance (Abeed,
                2026-11-25). Followers are a number only, never a list of
                names (privacy). */}
            <Stat value={club.follower_count} one="follower" many="followers" />
            <Stat value={club.executives.length} one="executive" many="executives" />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {club.can_edit ? (
            // Executives run the club, so they get "Edit page" instead of
            // Follow (plan decision). can_edit is never true for general
            // admins who aren't executives of this club.
            <Button onClick={() => onEdit('overview')}>
              <Pencil aria-hidden="true" />
              Edit page
            </Button>
          ) : (
            club.status === 'approved' && (
              <FollowButton
                clubId={club.id}
                clubName={club.name}
                isFollowing={club.is_following}
                onChange={onFollowChange}
              />
            )
          )}
        </div>
      </div>
    </header>
  )
}

function Stat({ value, one, many }: { value: number; one: string; many: string }) {
  return (
    <span className="flex items-baseline gap-1.5">
      <span className="text-display text-3xl leading-none">{value}</span>
      <span className="text-sm font-medium text-muted-foreground">{value === 1 ? one : many}</span>
    </span>
  )
}
