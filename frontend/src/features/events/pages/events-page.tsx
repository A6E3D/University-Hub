// Owner: Borhan Uddin (B2). US-1.1A "Browse upcoming events" (#14) -
// reference screen 02 Events table (docs/team-plan.md §6).
import { useCallback } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Page } from '@/components/page'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Badge } from '@/components/ui/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { listEvents } from '@/features/events/api'
import { EventPoster } from '@/features/events/components/event-poster'
import { EventStatusBadge } from '@/features/events/components/event-status-badge'
import { formatCost, formatEventWhen } from '@/features/events/format'
import type { EventCard } from '@/features/events/types'
import { useRequest } from '@/features/events/use-request'

const COLUMNS = ['Event', 'Host', 'Where', 'When', 'Cost', 'Status', 'Going', '↗'] as const

export function EventsPage() {
  const load = useCallback(() => listEvents(), [])
  const { state, retry } = useRequest('events', load)

  return (
    <Page eyebrow="Events · clubs + campus activities" title="What's on campus.">
      {state.status === 'loading' && <EventsTableSkeleton />}

      {state.status === 'error' && (
        <div
          role="alert"
          className="flex flex-col items-start gap-3 rounded-xl border-2 border-foreground bg-card p-6 shadow-hard-lg"
        >
          <p className="text-eyebrow text-destructive">Events couldn't be loaded.</p>
          <Button variant="outline" onClick={retry}>
            Retry
          </Button>
        </div>
      )}

      {state.status === 'success' && state.data.length === 0 && (
        <div className="flex min-h-56 flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-foreground bg-card p-6 text-center">
          <p className="text-eyebrow text-[13px]">No upcoming events</p>
          <p className="text-sm text-muted-foreground">Check back soon - clubs post new events all the time.</p>
        </div>
      )}

      {state.status === 'success' && state.data.length > 0 && <EventsTable events={state.data} />}
    </Page>
  )
}

function EventsTable({ events }: { events: EventCard[] }) {
  return (
    <Table>
      <TableHeader className="bg-brand-pink">
        <TableRow>
          {COLUMNS.map((column) => (
            <TableHead key={column} className={column === '↗' ? 'w-10 text-right' : undefined}>
              {column === '↗' ? <span className="sr-only">Open</span> : column}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {events.map((event) => (
          <EventRow key={event.id} event={event} />
        ))}
      </TableBody>
    </Table>
  )
}

function EventRow({ event }: { event: EventCard }) {
  const navigate = useNavigate()
  const open = () => navigate(`/events/${event.id}`)

  return (
    // The whole row opens the event. It's focusable and opens on Enter, so
    // it works from the keyboard too.
    <TableRow
      role="link"
      tabIndex={0}
      aria-label={`${event.title}, ${formatEventWhen(event.start_time, event.end_time)}`}
      onClick={open}
      onKeyDown={(e) => {
        if (e.key === 'Enter') open()
      }}
      className="cursor-pointer outline-none focus-visible:bg-accent"
    >
      <TableCell>
        <div className="flex items-center gap-3">
          <EventPoster src={event.poster_url} title={event.title} size="thumb" />
          <span className="max-w-[280px] truncate font-semibold">{event.title}</span>
        </div>
      </TableCell>
      <TableCell>
        <Link
          to={`/clubs/${event.club.id}`}
          className="text-link"
          // Don't also open the event when the club name is clicked.
          onClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
        >
          {event.club.name}
        </Link>
      </TableCell>
      <TableCell>
        <div className="max-w-[220px] truncate">{event.building_name ?? event.location_text}</div>
        {event.building_name && event.location_text !== event.building_name && (
          <div className="max-w-[220px] truncate text-xs text-muted-foreground">{event.location_text}</div>
        )}
      </TableCell>
      <TableCell>{formatEventWhen(event.start_time, event.end_time)}</TableCell>
      <TableCell>
        <Badge variant={event.is_free ? 'mint' : 'default'}>{formatCost(event.cost, event.is_free)}</Badge>
      </TableCell>
      <TableCell>
        <EventStatusBadge isHappeningNow={event.is_happening_now} />
      </TableCell>
      <TableCell>
        <span className="font-display text-[22px] leading-none">{event.attendee_count}</span>
        <span className="ml-1.5 text-xs text-muted-foreground">attending</span>
      </TableCell>
      <TableCell className="text-right">
        <span aria-hidden="true" className="text-lg leading-none">
          ↗
        </span>
      </TableCell>
    </TableRow>
  )
}

function EventsTableSkeleton() {
  return (
    <Table aria-busy="true" aria-label="Loading events">
      <TableHeader className="bg-brand-pink">
        <TableRow>
          {COLUMNS.map((column) => (
            <TableHead key={column}>{column === '↗' ? '' : column}</TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {Array.from({ length: 5 }, (_, row) => (
          <TableRow key={row}>
            <TableCell>
              <div className="flex items-center gap-3">
                <Skeleton className="size-10" />
                <Skeleton className="h-4 w-40" />
              </div>
            </TableCell>
            {COLUMNS.slice(1).map((column) => (
              <TableCell key={column}>
                <Skeleton className="h-4 w-20" />
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
