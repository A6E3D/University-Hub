// Owner: Borhan Uddin (B8).
import { useCallback } from 'react'
import { Link } from 'react-router-dom'
import { Badge } from '@/components/ui/badge'
import { BuildingLabel } from '@/components/building-label'
import { Button } from '@/components/ui/button'
import { Page } from '@/components/page'
import { Skeleton } from '@/components/ui/skeleton'
import { listMyEvents } from '@/features/events/api'
import { EventPoster } from '@/features/events/components/event-poster'
import { formatEventDay, formatEventTime } from '@/features/events/format'
import type { EventDetail } from '@/features/events/types'
import { useCurrentTime } from '@/features/events/use-current-time'
import { useRequest } from '@/features/events/use-request'

function EventGroup({
  title,
  events,
  emptyMessage,
  cancelled = false,
}: {
  title: string
  events: EventDetail[]
  emptyMessage: string
  cancelled?: boolean
}) {
  return (
    <section className="overflow-hidden rounded-xl border-2 border-foreground bg-card shadow-hard-lg">
      <div className="flex items-center justify-between border-b-2 border-foreground bg-brand-yellow px-5 py-3">
        <h2 className="text-display text-2xl">{title}</h2>
        <Badge variant={cancelled ? 'red' : 'lavender'}>{events.length}</Badge>
      </div>
      {events.length === 0 ? (
        <p className="px-5 py-8 text-center font-mono text-xs uppercase text-muted-foreground">{emptyMessage}</p>
      ) : (
        <ul className="divide-y divide-line">
          {events.map((event) => (
            <li key={event.id}>
              <Link
                to={`/events/${event.id}`}
                className="flex min-w-0 items-center gap-3 px-4 py-3 transition-colors hover:bg-accent sm:px-5"
              >
                <EventPoster src={event.poster_url} title={event.title} size="thumb" />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="truncate font-semibold">{event.title}</span>
                    {cancelled && <Badge variant="red">Cancelled</Badge>}
                  </span>
                  <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    <span>{formatEventDay(event.start_time)} · {formatEventTime(event.start_time, event.end_time)}</span>
                    <span>{event.club?.name ?? 'Student event'}</span>
                    <BuildingLabel name={event.building_name} fallback={event.location_text} />
                  </span>
                </span>
                <span aria-hidden="true" className="text-lg">↗</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export function MyEventsPage() {
  const load = useCallback(() => listMyEvents(), [])
  const { state, retry } = useRequest('my-events', load)
  const now = useCurrentTime()

  if (state.status === 'loading') {
    return (
      <Page title="My events." eyebrow="Events · your RSVPs">
        <div className="flex flex-col gap-4" aria-busy="true">
          <Skeleton className="h-52 w-full" />
          <Skeleton className="h-52 w-full" />
        </div>
      </Page>
    )
  }

  if (state.status === 'error') {
    return (
      <Page title="My events." eyebrow="Events · your RSVPs">
        <div role="alert" className="flex flex-col items-start gap-3 rounded-xl border-2 border-foreground bg-card p-6">
          <p>Couldn’t load your event registrations.</p>
          <Button variant="outline" onClick={retry}>Retry</Button>
        </div>
      </Page>
    )
  }

  const events = state.data
  const cancelled = events.filter((event) => event.status === 'cancelled')
  const active = events.filter(
    (event) => event.status !== 'cancelled' && Date.parse(event.end_time) > now,
  )
  const past = events.filter(
    (event) => event.status !== 'cancelled' && Date.parse(event.end_time) <= now,
  )

  return (
    <Page title="My events." eyebrow="Events · your RSVPs">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-muted-foreground">Events you’ve said you’re going to.</p>
        <Button variant="outline" render={<Link to="/events" />}>Browse events</Button>
      </div>
      {events.length === 0 ? (
        <div className="flex min-h-56 flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-foreground bg-card p-6 text-center">
          <p className="text-eyebrow">You haven’t RSVP’d to any events yet.</p>
          <Button render={<Link to="/events" />}>Find an event</Button>
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          <EventGroup title="Upcoming" events={active} emptyMessage="No upcoming events." />
          <EventGroup title="Past" events={past} emptyMessage="No past events." />
          <EventGroup title="Cancelled" events={cancelled} emptyMessage="No cancelled events." cancelled />
        </div>
      )}
    </Page>
  )
}
