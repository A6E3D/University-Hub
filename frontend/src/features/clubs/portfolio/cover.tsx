// Owner: Muhammad Abeed Hassan. Cover and logo for the club page (and, in
// step 4, the directory cards), so both always pick the same fallback.
import { useState } from 'react'
import { CATEGORY_BANNER, initials } from '@/features/clubs/category'
import type { ClubCategory } from '@/features/clubs/types'
import { cn } from '@/lib/utils'

type CoverSource = {
  cover_url: string | null
  cover_color: string | null
  category: ClubCategory
}

/** Cover order (plan decision): cover image -> colour the executives picked
 * -> category colour. So every club looks finished even with nothing uploaded. */
export function ClubCover({ club, className }: { club: CoverSource; className?: string }) {
  // Remember the URL that failed rather than a boolean, so the image is
  // retried automatically when an executive saves a new cover URL.
  const [brokenUrl, setBrokenUrl] = useState<string | null>(null)
  const showImage = club.cover_url !== null && club.cover_url !== brokenUrl

  return (
    <div
      className={cn(
        'relative overflow-hidden',
        // The category colour is a class (design tokens); a picked colour is
        // inline because it's user data, not a design value we could hard-code.
        !showImage && !club.cover_color && CATEGORY_BANNER[club.category],
        className,
      )}
      style={!showImage && club.cover_color ? { backgroundColor: club.cover_color } : undefined}
    >
      {showImage && (
        // <img> instead of a CSS background-image: no URL escaping inside CSS,
        // and onError lets a broken link fall back to the colour.
        <img
          src={club.cover_url!}
          alt=""
          className="absolute inset-0 size-full object-cover"
          onError={() => setBrokenUrl(club.cover_url)}
        />
      )}
    </div>
  )
}

/** Round logo, or the club's initials on its category colour when there is no
 * logo yet (or the link is broken). */
export function ClubLogo({
  club,
  className,
}: {
  club: { name: string; logo_url: string | null; category: ClubCategory }
  className?: string
}) {
  const [brokenUrl, setBrokenUrl] = useState<string | null>(null)
  const showImage = club.logo_url !== null && club.logo_url !== brokenUrl

  return (
    <div
      className={cn(
        'flex shrink-0 items-center justify-center overflow-hidden rounded-full border-[3px] border-foreground font-display text-ink',
        !showImage && CATEGORY_BANNER[club.category],
        className,
      )}
    >
      {showImage ? (
        <img
          src={club.logo_url!}
          alt={`${club.name} logo`}
          className="size-full object-cover"
          onError={() => setBrokenUrl(club.logo_url)}
        />
      ) : (
        <span aria-hidden="true">{initials(club.name)}</span>
      )}
    </div>
  )
}
