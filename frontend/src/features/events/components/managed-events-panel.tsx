// Owner: Muhammad Abeed Hassan (event management; backend by Borhan Uddin).
// The events table with status filters and Edit / Publish / Cancel on each row.
//
// Decision: this is a component, not just a page, because two places show it:
// /events/manage (club executives see their clubs' events) and the Events tab
// of the admin page (a general admin sees every club's events, since
// GET /events/managed returns all approved clubs' events for admins).
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { cancelEvent, listManagedEvents, publishEvent } from '@/features/events/api'
import { EventPoster } from '@/features/events/components/event-poster'
import { EventStatusBadge } from '@/features/events/components/event-status-badge'
import { apiErrorMessage, formatCost, formatEventDay, formatEventTime } from '@/features/events/format'
import type { EventDetail, EventStatus } from '@/features/events/types'
import { useRequest } from '@/features/events/use-request'

type StatusFilter = 'all' | EventStatus

const FILTERS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'draft', label: 'Draft' },
  { value: 'published', label: 'Published' },
  { value: 'cancelled', label: 'Cancelled' },
]

const COLUMNS = ['Event', 'Club', 'When', 'Cost', 'Status', 'Actions'] as const

export function ManagedEventsPanel() {
  const [filter, setFilter] = useState<StatusFilter>('all')
  const [busyId, setBusyId] = useState<number | null>(null)
  const [toCancel, setToCancel] = useState<EventDetail | null>(null)

  // Module-level function = stable reference, so no useCallback needed.
  const { state, retry, setData } = useRequest('events-managed', listManagedEvents)

  const events = state.status === 'success' ? state.data : []
  const counts = {
    all: events.length,
    draft: events.filter((e) => e.status === 'draft').length,
    published: events.filter((e) => e.status === 'published').length,
    cancelled: events.filter((e) => e.status === 'cancelled').length,
  }
  const visible = filter === 'all' ? events : events.filter((e) => e.status === filter)

  /** Runs one publish/cancel call, then swaps the returned event into the
   * list in place - no refetch, so the table doesn't flash or lose the filter. */
  const run = async (event: EventDetail, action: () => Promise<EventDetail>, success: string, failure: string) => {
    setBusyId(event.id)
    try {
      const updated = await action()
      setData(events.map((e) => (e.id === updated.id ? updated : e)))
      toast.success(success)
    } catch (error) {
      toast.error(apiErrorMessage(error, failure))
    } finally {
      setBusyId(null)
      setToCancel(null)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ToggleGroup
          aria-label="Filter by status"
          value={[filter]}
          onValueChange={(value) => {
            // Clicking the selected pill would empty the group; keep one selected.
            if (value.length > 0) setFilter(value[0] as StatusFilter)
          }}
        >
          {FILTERS.map(({ value, label }) => (
            <ToggleGroupItem key={value} value={value}>
              {label}
              {state.status === 'success' && <span className="font-mono text-xs opacity-70">{counts[value]}</span>}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <Button render={<Link to="/events/new/club" />}>
          New event <span className="text-lg leading-none">↗</span>
        </Button>
      </div>

      {state.status === 'loading' && <ManageSkeleton />}

      {state.status === 'error' && (
        <div role="alert" className="flex flex-col items-start gap-3 rounded-xl border-2 border-foreground bg-card p-6 shadow-hard-lg">
          <p className="text-eyebrow text-destructive">{apiErrorMessage(state.error, "Your events couldn't be loaded.")}</p>
          <Button variant="outline" onClick={retry}>
            Retry
          </Button>
        </div>
      )}

      {state.status === 'success' && events.length === 0 && (
        <div className="flex min-h-56 flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-foreground bg-card p-6 text-center">
          {/* Exact copy from the plan (B4). */}
          <p className="text-eyebrow text-[13px]">You haven't created any events yet</p>
          <Button render={<Link to="/events/new/club" />}>
            Create your first event <span className="text-lg leading-none">↗</span>
          </Button>
        </div>
      )}

      {state.status === 'success' && events.length > 0 && visible.length === 0 && (
        <div className="flex min-h-40 flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-foreground bg-card p-6 text-center">
          <p className="text-eyebrow text-[13px]">No {filter} events</p>
          <Button variant="outline" onClick={() => setFilter('all')}>
            Show all
          </Button>
        </div>
      )}

      {state.status === 'success' && visible.length > 0 && (
        <Table>
          <TableHeader className="bg-brand-pink">
            <TableRow>
              {COLUMNS.map((c) => (
                <TableHead key={c}>{c}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {visible.map((event) => (
              <TableRow key={event.id}>
                <TableCell>
                  <Link to={`/events/${event.id}`} className="flex items-center gap-3">
                    <EventPoster src={event.poster_url} title={event.title} size="thumb" />
                    <span className="max-w-[260px] truncate font-semibold text-link">{event.title}</span>
                  </Link>
                </TableCell>
                <TableCell>{event.club?.name ?? 'Student event'}</TableCell>
                <TableCell className="whitespace-normal">
                  <span className="whitespace-nowrap">{formatEventDay(event.start_time)} ·</span>{' '}
                  <span className="whitespace-nowrap">{formatEventTime(event.start_time, event.end_time)}</span>
                </TableCell>
                <TableCell>
                  <Badge variant={event.is_free ? 'mint' : 'default'}>{formatCost(event.cost, event.is_free)}</Badge>
                </TableCell>
                <TableCell>
                  <EventStatusBadge isHappeningNow={event.is_happening_now} status={event.status} />
                </TableCell>
                <TableCell>
                  <div className="flex flex-wrap gap-1.5">
                    <Button variant="outline" size="sm" render={<Link to={`/events/${event.id}/edit`} />}>
                      Edit
                    </Button>
                    {/* A cancelled event can be published again; the backend
                        refuses (409) if it has already ended. */}
                    {event.status !== 'published' && (
                      <Button
                        size="sm"
                        disabled={busyId === event.id}
                        onClick={() => run(event, () => publishEvent(event.id), 'Event published', "Couldn't publish the event")}
                      >
                        Publish
                      </Button>
                    )}
                    {event.status !== 'cancelled' && (
                      <Button variant="destructive" size="sm" disabled={busyId === event.id} onClick={() => setToCancel(event)}>
                        Cancel
                      </Button>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      {/* Cancelling hides the event from students, so it asks first (a publish
          is undone with one click; this is the destructive one). */}
      <AlertDialog
        open={toCancel !== null}
        onOpenChange={(open) => {
          if (!open && busyId === null) setToCancel(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel this event?</AlertDialogTitle>
            <AlertDialogDescription>
              "{toCancel?.title}" will disappear from the events list and the map. You can publish it again later.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busyId !== null}>Keep it</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={busyId !== null}
              onClick={() => toCancel && run(toCancel, () => cancelEvent(toCancel.id), 'Event cancelled', "Couldn't cancel the event")}
            >
              Cancel event
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

function ManageSkeleton() {
  return (
    <Table aria-busy="true" aria-label="Loading your events">
      <TableHeader className="bg-brand-pink">
        <TableRow>
          {COLUMNS.map((c) => (
            <TableHead key={c}>{c}</TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {Array.from({ length: 4 }, (_, row) => (
          <TableRow key={row}>
            {COLUMNS.map((c) => (
              <TableCell key={c}>
                <Skeleton className="h-4 w-24" />
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
