// Owner: Muhammad Abeed Hassan. A row of photos: 4 at a time with arrows /
// swipe for the next ones, and "View all" to show every photo as a grid
// (arrows go away). Shared by the club gallery and the profile's liked and
// saved photos, so all three behave the same (Abeed, 2026-11-26).
import { type ReactNode, useState } from 'react'
import { ChevronDown, ChevronUp } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Carousel } from '@/features/clubs/portfolio/carousel'

/** Photos per "page": 4 on desktop (Abeed's spec), 2 on phones. */
const PER_PAGE = 4

// Hover pop: grows and lifts above its neighbours, mouse only (Tailwind v4's
// hover: needs a real pointer), off for reduced motion.
const tile =
  'relative aspect-square rounded-sm transition-[transform,box-shadow] duration-200 ease-out hover:z-10 hover:scale-110 hover:shadow-hard-lg motion-reduce:transition-none motion-reduce:hover:scale-100'

export function PhotoRow<T extends { id: number; url: string }>({
  photos,
  label,
  onOpen,
  describe,
  overlay,
}: {
  photos: T[]
  /** What the photos are, for screen readers ("Gallery", "Liked photos"). */
  label: string
  /** Opens the viewer at this photo. */
  onOpen: (index: number) => void
  /** Button label for one photo, e.g. "Open photo from Art Club". */
  describe: (photo: T) => string
  /** Extra controls on a photo (the executives' ⋯ menu on the club page). */
  overlay?: (photo: T) => ReactNode
}) {
  const [all, setAll] = useState(false)

  const render = (photo: T, index: number) => (
    <div className={tile}>
      {/* Whole photo is the button; the overlay sits beside it, not inside
          (a button inside a button isn't valid HTML). */}
      <button
        type="button"
        onClick={() => onOpen(index)}
        aria-label={describe(photo)}
        className="block size-full overflow-hidden rounded-sm bg-muted focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
      >
        <img src={photo.url} alt="" loading="lazy" className="size-full object-cover" />
      </button>
      {overlay?.(photo)}
    </div>
  )

  return (
    <div className="flex flex-col gap-4">
      {all ? (
        <ul aria-label={label} className="grid grid-cols-2 gap-1 md:grid-cols-4">
          {photos.map((photo, index) => (
            <li key={photo.id}>{render(photo, index)}</li>
          ))}
        </ul>
      ) : (
        <Carousel
          items={photos}
          getKey={(photo) => photo.id}
          renderItem={render}
          label={label}
          // Exactly 2 (phone) / 4 (desktop) per view: the item width is the
          // row width minus the 4px gaps between them, divided evenly.
          itemClassName="basis-[calc((100%-4px)/2)] md:basis-[calc((100%-12px)/4)]"
        />
      )}
      {photos.length > PER_PAGE && (
        <Button variant="outline" size="sm" className="self-center" aria-expanded={all} onClick={() => setAll((v) => !v)}>
          {all ? <ChevronUp aria-hidden="true" /> : <ChevronDown aria-hidden="true" />}
          {all ? 'Show as a row' : `View all ${photos.length} photos`}
        </Button>
      )}
    </div>
  )
}
