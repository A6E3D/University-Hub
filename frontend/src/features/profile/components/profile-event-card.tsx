// Owner: Muhammad Abeed Hassan. An event on my profile (from a club I follow,
// or one I'm going to). Looks like the club page's event cards, plus the club
// it's from, because a profile mixes events from many clubs.
import { Link } from 'react-router-dom'
import { CalendarCheck, MapPin } from 'lucide-react'
import { ClubLogo } from '@/features/clubs/portfolio/cover'
import { HappeningNow } from '@/features/clubs/portfolio/happening-now'
import { EventPoster } from '@/features/events/components/event-poster'
import { formatEventDay, formatEventTime } from '@/features/events/format'
import type { ProfileEvent } from '@/features/profile/types'
import { cn } from '@/lib/utils'

export function ProfileEventCard({ event, live }: { event: ProfileEvent; live: boolean }) {
  return (
    <li
      className={cn(
        'relative flex flex-col overflow-hidden rounded-xl border-2 border-foreground bg-card shadow-hard transition-[transform,box-shadow] duration-200 hover:z-10 hover:scale-[1.03] hover:shadow-hard-lg motion-reduce:transition-none motion-reduce:hover:scale-100',
        live && 'border-brand-mint ring-2 ring-brand-mint',
      )}
    >
      <EventPoster src={event.image_url} title={event.title} className="rounded-none border-0 border-b-2" />
      <span className="absolute top-2 left-2 flex flex-wrap gap-1.5">
        {live && <HappeningNow />}
        {event.going && (
          // Pink = events. Says why it's here when I don't follow the club.
          <span className="inline-flex items-center gap-1 rounded-full border-2 border-foreground bg-brand-pink px-2.5 py-1 text-xs font-semibold text-ink uppercase shadow-hard-sm">
            <CalendarCheck aria-hidden="true" className="size-3.5" />
            Going
          </span>
        )}
      </span>

      <div className="flex flex-1 flex-col gap-2 p-4">
        <h3 className="text-lg leading-snug font-semibold">
          {/* Whole card opens the event (stretched link), like the club page. */}
          <Link to={`/events/${event.id}`} className="after:absolute after:inset-0 hover:underline">
            {event.title}
          </Link>
        </h3>
        <p className="text-sm font-medium text-foreground/85">
          {formatEventDay(event.start_time)} · {formatEventTime(event.start_time, event.end_time)}
        </p>
        <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <MapPin aria-hidden="true" className="size-4 shrink-0" />
          <span className="truncate">{event.location_text}</span>
        </p>
        {/* The club: its own link, above the card-wide link (z-10). */}
        <Link
          to={`/clubs/${event.club.id}`}
          className="relative z-10 mt-auto inline-flex items-center gap-2 self-start rounded-full pr-2 text-sm font-medium hover:underline"
        >
          <ClubLogo club={event.club} className="size-7 border-2 text-[10px]" />
          {event.club.name}
        </Link>
      </div>
    </li>
  )
}
