// Owner: Muhammad Abeed Hassan. One club in the clubs directory (/clubs).
//
// Decisions (docs/club-page-decisions.md, "Clubs directory"):
// - Looks like a small version of the club page: the uploaded cover across
//   the top (falling back to the picked colour, then the category colour)
//   and the round logo overlapping it, so a club is recognisable in both
//   places. Reuses the club page's ClubCover / ClubLogo so the fallbacks are
//   identical.
// - Shows followers (not the old "members", which also counted executives),
//   as a bold number like the club page's stats.
// - "Following ✓" tag on clubs you follow, and a Follow button on the card
//   itself so you can follow without opening the club. Executives of the club
//   see "You run this" instead (they can't follow their own club).
// - The whole card opens the club: the name link is stretched over the card
//   (after:inset-0), and the Follow button sits above it (relative z-10), so
//   there's no button nested inside a link.
// - Hover pop like the gallery: grows a little and lifts above its
//   neighbours, mouse only (Tailwind v4's hover: needs a real pointer).
import { Link } from 'react-router-dom'
import { Check } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { ClubCover, ClubLogo } from '@/features/clubs/portfolio/cover'
import { FollowButton } from '@/features/clubs/portfolio/follow-button'
import type { FollowResult } from '@/features/clubs/portfolio/types'
import type { ClubSummary } from '@/features/clubs/types'

export function ClubCard({
  club,
  onFollowChange,
}: {
  club: ClubSummary
  /** The server's new follow state, so the list (and tab counts) update. */
  onFollowChange: (result: FollowResult) => void
}) {
  return (
    // A <div>, not an <li>: the caller supplies the list item, so the same
    // card works in the directory grid and in carousels.
    <div className="relative flex h-full flex-col rounded-xl border-2 border-foreground bg-card shadow-hard transition-[transform,box-shadow] duration-200 ease-out hover:z-10 hover:scale-[1.03] hover:shadow-hard-lg motion-reduce:transition-none motion-reduce:hover:scale-100">
      {/* Cover, clipped to the card's rounded top corners. */}
      <div className="relative overflow-hidden rounded-t-[10px]">
        <ClubCover club={club} className="h-36 border-b-2 border-foreground" />
        {club.is_following && (
          // Dark chip: readable on any cover photo or colour.
          <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-ink/80 px-2.5 py-1 font-mono text-[11px] font-semibold text-cream uppercase backdrop-blur-sm">
            <Check aria-hidden="true" className="size-3.5" />
            Following
          </span>
        )}
        <Badge variant="default" className="absolute top-2 right-2">
          {club.category}
        </Badge>
      </div>

      <div className="flex flex-1 flex-col gap-2 px-4 pb-4">
        {/* Logo pulled up over the cover, like the club page. `relative` is
            needed: the cover above is positioned (relative), and a positioned
            element paints over a non-positioned one even when it comes
            earlier, which hid the top half of the logo behind the cover. */}
        <ClubLogo club={club} className="relative -mt-9 size-[72px] border-[3px] text-2xl" />
        <h2 className="text-lg leading-snug font-semibold">
          <Link
            to={`/clubs/${club.id}`}
            className="after:absolute after:inset-0 after:rounded-xl hover:underline focus-visible:underline focus-visible:outline-none"
          >
            {club.name}
          </Link>
        </h2>
        <p className="line-clamp-3 text-sm text-muted-foreground">{club.description}</p>

        <div className="mt-auto flex items-center justify-between gap-2 pt-2">
          <span className="flex items-baseline gap-1.5">
            <span className="text-display text-2xl leading-none">{club.follower_count}</span>
            <span className="text-sm font-medium text-muted-foreground">
              {club.follower_count === 1 ? 'follower' : 'followers'}
            </span>
          </span>
          {club.is_executive ? (
            <Badge variant="yellow">You run this</Badge>
          ) : (
            <FollowButton
              clubId={club.id}
              clubName={club.name}
              isFollowing={club.is_following}
              onChange={onFollowChange}
              size="sm"
              // Above the card-wide link, so clicking Follow doesn't open the club.
              className="relative z-10"
            />
          )}
        </div>
      </div>
    </div>
  )
}
