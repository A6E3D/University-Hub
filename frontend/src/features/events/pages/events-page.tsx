// Owner: Borhan Uddin (B2, B3). US-1.1A "Browse upcoming events" (#14) and
// US-1.2A "Filter events by free or paid" + search (#15) - reference screen
// 02 Events table (docs/team-plan.md §6).
import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { CalendarDays, SearchIcon } from 'lucide-react'
import { BuildingLabel } from '@/components/building-label'
import { Page } from '@/components/page'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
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
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { listEvents, type CostFilter } from '@/features/events/api'
import { EventPoster } from '@/features/events/components/event-poster'
import { EventStatusBadge } from '@/features/events/components/event-status-badge'
import { formatCost, formatEventDay, formatEventTime, formatEventWhen } from '@/features/events/format'
import type { EventCard } from '@/features/events/types'
import { useRequest } from '@/features/events/use-request'

const COLUMNS = ['Event', 'Host', 'Where', 'When', 'Cost', 'Status', 'Going', '↗'] as const

const COST_FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'free', label: 'Free' },
  { value: 'paid', label: 'Paid' },
] as const satisfies readonly { value: CostFilter; label: string }[]

// Long enough that we don't hit the backend on every keystroke, short enough
// that results still feel instant.
const SEARCH_DEBOUNCE_MS = 300

type EventsResult = { events: EventCard[]; counts: Record<CostFilter, number> }

// The URL can be edited by hand, so anything unknown means "all".
function parseCost(value: string | null | undefined): CostFilter {
  return value === 'free' || value === 'paid' ? value : 'all'
}

// Defaults are left out so a plain /events stays a plain /events.
function toSearchParams(cost: CostFilter, q: string): URLSearchParams {
  const params = new URLSearchParams()
  if (cost !== 'all') params.set('cost', cost)
  if (q) params.set('q', q)
  return params
}

export function EventsPage() {
  // The URL is the source of truth for the filters, so refresh, back/forward
  // and shared links all show the same results.
  const [searchParams, setSearchParams] = useSearchParams()
  const cost = parseCost(searchParams.get('cost'))
  const q = (searchParams.get('q') ?? '').trim()

  // What's in the search box right now. It only reaches the URL (and so the
  // backend) once typing pauses.
  const [searchText, setSearchText] = useState(q)

  // Back/forward changes the URL without touching the box, so pull the new q
  // back in. Done during render, not in an effect (React's "adjust state when
  // a prop changes" pattern), and skipped when the box already matches, so a
  // trailing space mid-typing isn't eaten.
  const [syncedQ, setSyncedQ] = useState(q)
  if (q !== syncedQ) {
    setSyncedQ(q)
    if (q !== searchText.trim()) setSearchText(q)
  }

  useEffect(() => {
    const next = searchText.trim()
    if (next === q) return
    // replace, not push: Back should skip half-typed searches.
    const timer = setTimeout(
      () => setSearchParams(toSearchParams(cost, next), { replace: true }),
      SEARCH_DEBOUNCE_MS,
    )
    // A new keystroke cancels the pending update and restarts the wait.
    return () => clearTimeout(timer)
  }, [searchText, q, cost, setSearchParams])

  const load = useCallback(async (): Promise<EventsResult> => {
    // Pill counts ignore the cost filter (otherwise "Paid" would read 0 while
    // "Free" is selected), so a filtered view also fetches the q-only list.
    const [events, unfiltered] = await Promise.all([
      listEvents({ cost, q }),
      cost === 'all' ? null : listEvents({ q }),
    ])
    const pool = unfiltered ?? events
    const free = pool.filter((event) => event.is_free).length
    return { events, counts: { all: pool.length, free, paid: pool.length - free } }
  }, [cost, q])
  const { state, retry } = useRequest(`events?${toSearchParams(cost, q)}`, load)
  const events = state.status === 'success' ? state.data.events : null

  useEffect(() => {
    if (!events) return
    const nextEnd = events
      .map((event) => Date.parse(event.end_time))
      .filter((endTime) => endTime > Date.now())
      .reduce<number | null>((earliest, endTime) => (earliest === null || endTime < earliest ? endTime : earliest), null)
    if (nextEnd === null) return

    const timer = setTimeout(() => retry(), Math.max(0, nextEnd - Date.now() + 100))
    return () => clearTimeout(timer)
  }, [events, retry])

  const isFiltered = cost !== 'all' || q !== ''
  const counts = state.status === 'success' ? state.data.counts : null

  const clearFilters = () => {
    setSearchText('')
    setSearchParams(new URLSearchParams())
  }

  const filterPills = (
    <ToggleGroup
      aria-label="Filter events by cost"
      value={[cost]}
      onValueChange={(value) => {
        // Clicking the selected pill would empty the group; keep one selected.
        if (value.length === 0) return
        // Read the box, not the URL, so a search still waiting on the
        // debounce isn't dropped.
        setSearchParams(toSearchParams(parseCost(value[0]), searchText.trim()))
      }}
    >
      {COST_FILTERS.map(({ value, label }) => (
        <ToggleGroupItem key={value} value={value}>
          {label}
          {counts && <span className="font-mono text-xs opacity-70">{counts[value]}</span>}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )

  return (
    <Page eyebrow="Events · clubs + campus activities" title="What's on campus." actions={filterPills}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full max-w-md">
          <SearchIcon
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="search"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Search events by name"
            aria-label="Search events by name"
            // Same limit as the backend's q, so a long paste can't 422.
            maxLength={100}
            className="pl-10"
          />
        </div>
        <div className="flex items-center gap-3">
          {state.status === 'success' && (
            <p className="text-eyebrow" aria-live="polite">
              {state.data.events.length} {state.data.events.length === 1 ? 'event' : 'events'}
            </p>
          )}
          <Button variant="outline" render={<Link to="/events/mine" />}>
            <CalendarDays aria-hidden="true" />
            My events
          </Button>
        </div>
      </div>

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

      {state.status === 'success' && state.data.events.length === 0 && isFiltered && (
        <div className="flex min-h-56 flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-foreground bg-card p-6 text-center">
          {/* Exact copy from AT-1.2A. */}
          <p className="text-eyebrow text-[13px]">No event found</p>
          <Button variant="outline" onClick={clearFilters}>
            Clear filters
          </Button>
        </div>
      )}

      {state.status === 'success' && state.data.events.length === 0 && !isFiltered && (
        <div className="flex min-h-56 flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-foreground bg-card p-6 text-center">
          <p className="text-eyebrow text-[13px]">No upcoming events</p>
          <p className="text-sm text-muted-foreground">Check back soon - clubs post new events all the time.</p>
        </div>
      )}

      {state.status === 'success' && state.data.events.length > 0 && <EventsTable events={state.data.events} />}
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
        {event.club ? (
          <Link
            to={`/clubs/${event.club.id}`}
            className="text-link"
            // Don't also open the event when the club name is clicked.
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
          >
            {event.club.name}
          </Link>
        ) : (
          <span className="text-muted-foreground">Student event</span>
        )}
      </TableCell>
      <TableCell>
        <BuildingLabel
          name={event.building_name}
          fallback={event.location_text}
          className="max-w-[220px]"
        />
        {event.building_name && event.location_text !== event.building_name && (
          <div className="max-w-[220px] truncate text-xs text-muted-foreground">{event.location_text}</div>
        )}
      </TableCell>
      {/* Allowed to wrap (cells are nowrap by default) so the whole table fits
          a desktop screen; it only breaks between the day and the time. */}
      <TableCell className="whitespace-normal">
        <span className="whitespace-nowrap">{formatEventDay(event.start_time)} ·</span>{' '}
        <span className="whitespace-nowrap">{formatEventTime(event.start_time, event.end_time)}</span>
      </TableCell>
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
