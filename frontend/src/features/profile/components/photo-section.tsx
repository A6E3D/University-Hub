// Owner: Muhammad Abeed Hassan. Liked / Saved photos on the profile: a heading
// and count, then the same PhotoRow as the club gallery (4 at a time with
// arrows / swipe, "View all" for the grid; Abeed: "same implementation as the
// gallery"). Captions only show in the viewer.
import { PhotoRow } from '@/features/clubs/portfolio/photo-row'
import type { ProfilePhoto } from '@/features/profile/types'

export function PhotoSection({
  title,
  photos,
  empty,
  onOpen,
}: {
  title: string
  photos: ProfilePhoto[]
  /** What to say when there are none yet. */
  empty: string
  onOpen: (index: number) => void
}) {
  const headingId = `${title.toLowerCase().replace(/\s+/g, '-')}-heading`
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-4">
      {/* No "N photos" count: "View all N photos" under the row already
          says it (Abeed, 2026-11-26). */}
      <h2 id={headingId} className="text-display text-3xl">
        {title}
      </h2>
      {photos.length === 0 ? (
        <p className="rounded-xl border-2 border-dashed border-foreground px-5 py-8 text-center text-sm text-muted-foreground">{empty}</p>
      ) : (
        <PhotoRow photos={photos} label={title} onOpen={onOpen} describe={(photo) => `Open photo from ${photo.club.name}`} />
      )}
    </section>
  )
}
