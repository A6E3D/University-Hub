// Owner: Muhammad Abeed Hassan. A row you can swipe sideways, with arrow
// buttons - the Facebook "People you may know" pattern (Abeed, 2026-11-26).
// Used for gallery photos (club page), liked / saved photos and "Clubs you
// might like" (profile).
//
// Decisions (docs/profile-decisions.md, "Carousel"):
// - It's a real scrolling row with CSS scroll-snap, not a slideshow that
//   swaps items: swipe on phones and two-finger scroll on trackpads work for
//   free, and it always stops neatly on an item.
// - The arrows scroll one "page" (the visible width). The left arrow is
//   hidden at the start and the right one at the end, so they never point at
//   nothing. Arrows only on bigger screens; phones swipe.
// - The row has padding inside it (pulled back out with negative margins so
//   it still lines up with the page): a scrolling box clips whatever pokes
//   out, and the hover pop needs room to grow.
// - Edges are measured with a ResizeObserver, so the arrows are right after
//   a window resize or when items are added/removed.
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'

/** Matches the row's inner padding (px-4 = 16px), so "one page" is exact. */
const INNER_PADDING = 16

const arrow =
  'absolute top-1/2 z-20 hidden size-11 -translate-y-1/2 items-center justify-center rounded-full bg-ink/75 text-cream shadow-hard-sm backdrop-blur-sm transition-colors hover:bg-ink focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none md:flex'

export function Carousel<T>({
  items,
  getKey,
  renderItem,
  itemClassName,
  label,
}: {
  items: T[]
  getKey: (item: T) => string | number
  renderItem: (item: T, index: number) => ReactNode
  /** Width of each item, e.g. a quarter of the row on desktop. */
  itemClassName: string
  /** What the row holds, for screen readers ("Liked photos"). */
  label: string
}) {
  const row = useRef<HTMLUListElement>(null)
  const [edges, setEdges] = useState({ atStart: true, atEnd: true })

  const measure = useCallback(() => {
    const el = row.current
    if (!el) return
    // 4px slack: scroll positions can be fractional at some zoom levels.
    setEdges({ atStart: el.scrollLeft <= 4, atEnd: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4 })
  }, [])

  useEffect(() => {
    const el = row.current
    if (!el) return
    // ResizeObserver also fires once right away, which does the first measure.
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [measure, items.length])

  const page = (direction: 1 | -1) => {
    const el = row.current
    if (!el) return
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    el.scrollBy({ left: direction * (el.clientWidth - 2 * INNER_PADDING), behavior: reduceMotion ? 'auto' : 'smooth' })
  }

  return (
    <div className="relative">
      <ul
        ref={row}
        onScroll={measure}
        aria-label={label}
        className="-mx-4 -my-4 flex snap-x snap-mandatory scroll-px-4 gap-1 overflow-x-auto px-4 py-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {items.map((item, index) => (
          <li key={getKey(item)} className={cn('shrink-0 snap-start', itemClassName)}>
            {renderItem(item, index)}
          </li>
        ))}
      </ul>
      {!edges.atStart && (
        <button type="button" aria-label="Previous" onClick={() => page(-1)} className={cn(arrow, '-left-3')}>
          <ChevronLeft aria-hidden="true" className="size-6" />
        </button>
      )}
      {!edges.atEnd && (
        <button type="button" aria-label="Next" onClick={() => page(1)} className={cn(arrow, '-right-3')}>
          <ChevronRight aria-hidden="true" className="size-6" />
        </button>
      )}
    </div>
  )
}
