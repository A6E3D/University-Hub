// Owner: Muhammad Abeed Hassan. Past events: date and photo count only (plan
// decision: time and place stop mattering once it's over). Clicking an event
// with photos opens them in the photo viewer; one without photos opens its
// event page instead, so the click always goes somewhere useful.
import { Link } from 'react-router-dom'
import { format, parseISO } from 'date-fns'
import { Images } from 'lucide-react'
import type { PortfolioEvent } from '@/features/clubs/portfolio/types'
import { EventPoster } from '@/features/events/components/event-poster'

const card =
  'flex h-full w-full flex-col overflow-hidden rounded-lg border-2 border-foreground bg-card text-left shadow-hard-sm transition-transform hover:-translate-y-0.5 focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none'

export function PastEvents({
  events,
  onOpenPhotos,
}: {
  events: PortfolioEvent[]
  /** Opens the viewer on this event's photos. */
  onOpenPhotos: (event: PortfolioEvent) => void
}) {
  // Hidden when empty: "proof the club is active" is the point of this
  // section, and an empty box would say the opposite.
  if (events.length === 0) return null

  return (
    <section aria-labelledby="past-heading" className="flex flex-col gap-4">
      <h2 id="past-heading" className="text-display text-3xl">
        Past events
      </h2>
      {/* 3 per row on wide screens (was 4) so each event picture is larger
          (Abeed, 2026-11-25). */}
      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {events.map((event) => {
          const body = (
            <>
              <EventPoster src={event.image_url} title={event.title} className="rounded-none border-0 border-b-2" />
              <span className="flex flex-col gap-1 p-3">
                <span className="truncate text-lg font-semibold">{event.title}</span>
                {/* Readable date: normal-case and full contrast, not 11px caps. */}
                <span className="text-sm font-medium text-foreground/85">
                  {format(parseISO(event.start_time), 'EEE, MMM d, yyyy')}
                </span>
                <span className="mt-1 inline-flex items-center gap-1.5 text-sm text-muted-foreground">
                  <Images aria-hidden="true" className="size-4" />
                  {event.photo_count} {event.photo_count === 1 ? 'photo' : 'photos'}
                </span>
              </span>
            </>
          )
          return (
            <li key={event.id}>
              {event.photo_count > 0 ? (
                <button type="button" className={card} onClick={() => onOpenPhotos(event)} aria-label={`See photos from ${event.title}`}>
                  {body}
                </button>
              ) : (
                <Link to={`/events/${event.id}`} className={card}>
                  {body}
                </Link>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
