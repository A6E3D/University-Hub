// Owner: Borhan Uddin (B2). US-1.1A event details (#14) - laid out like the
// design's event detail panel (docs/team-plan.md §6.3), as a full page.
import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { BuildingLabel } from '@/components/building-label'
import { Page } from '@/components/page'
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
import {
  cancelEvent,
  getEvent,
  isSignedUpForEvent,
  publishEvent,
  signUpForEvent,
} from '@/features/events/api'
import { EventPoster } from '@/features/events/components/event-poster'
import { EventStatusBadge } from '@/features/events/components/event-status-badge'
import {
  apiErrorMessage,
  formatCost,
  formatEventDay,
  formatEventTime,
  isNotFound,
} from '@/features/events/format'
import type { EventDetail } from '@/features/events/types'
import { useCurrentTime } from '@/features/events/use-current-time'
import { useRequest } from '@/features/events/use-request'

const NOT_FOUND = new Error('not found')

export function EventDetailPage() {
  const { id } = useParams()
  const eventId = /^\d+$/.test(id ?? '') ? Number(id) : null

  const load = useCallback(
    () => (eventId === null ? Promise.reject(NOT_FOUND) : getEvent(eventId)),
    [eventId],
  )
  const { state, retry, setData } = useRequest(`event:${id}`, load)

  if (state.status === 'loading') return <DetailSkeleton />

  if (state.status === 'error') {
    const notFound = state.error === NOT_FOUND || isNotFound(state.error)
    return (
      <Page eyebrow="Events" title={notFound ? 'Event not found.' : "Couldn't load this event."}>
        <div
          role="alert"
          className="flex flex-col items-start gap-4 rounded-xl border-2 border-foreground bg-card p-6 shadow-hard-lg"
        >
          <p className="text-muted-foreground">
            {notFound
              ? "This event doesn't exist, or it isn't published yet."
              : 'Check your connection and try again.'}
          </p>
          <div className="flex flex-wrap gap-2">
            {!notFound && <Button onClick={retry}>Retry</Button>}
            <Button variant="outline" render={<Link to="/events" />}>
              ← Back to events
            </Button>
          </div>
        </div>
      </Page>
    )
  }

  return <EventDetailView event={state.data} onChange={setData} />
}

function EventDetailView({ event, onChange }: { event: EventDetail; onChange: (event: EventDetail) => void }) {
  const [attendance, setAttendance] = useState<
    | { eventId: number; status: 'loaded'; attending: boolean }
    | { eventId: number; status: 'error' }
    | null
  >(null)
  const [attendanceAttempt, setAttendanceAttempt] = useState(0)
  const [signingUp, setSigningUp] = useState(false)
  const now = useCurrentTime()

  useEffect(() => {
    let active = true
    isSignedUpForEvent(event.id).then(
      (attending) => {
        if (active) setAttendance({ eventId: event.id, status: 'loaded', attending })
      },
      (error: unknown) => {
        if (active) {
          setAttendance({ eventId: event.id, status: 'error' })
          toast.error(apiErrorMessage(error, "Couldn't check your RSVP status"))
        }
      },
    )
    return () => {
      active = false
    }
  }, [event.id, attendanceAttempt])

  const currentAttendance = attendance?.eventId === event.id ? attendance : null
  const hasEnded = now >= Date.parse(event.end_time)
  const canRsvp = event.status === 'published' && !hasEnded

  const handleSignUp = async () => {
    if (signingUp) return
    setSigningUp(true)
    try {
      const updatedEvent = await signUpForEvent(event.id)
      onChange({ ...event, attendee_count: updatedEvent.attendee_count })
      setAttendance({ eventId: event.id, status: 'loaded', attending: true })
      toast.success("You're going!")
    } catch (error) {
      toast.error(apiErrorMessage(error, "Couldn't RSVP for this event"))
    } finally {
      setSigningUp(false)
    }
  }

  // The map only shows published events, so drafts/cancelled ones get no map link.
  const onMap = event.status === 'published' && event.latitude !== null && event.longitude !== null
  const whatToBring = event.what_to_bring?.trim()
  const description = event.description.trim()
  const where = event.building_name ?? event.location_text
  // "Room" is the free-text location when it adds something to the building.
  const room = event.building_name && event.location_text !== event.building_name ? event.location_text : null

  const details: { label: string; value: string }[] = [
    { label: 'When', value: formatEventDay(event.start_time) },
    { label: 'Time', value: formatEventTime(event.start_time, event.end_time) },
    { label: 'Where', value: where },
    ...(room ? [{ label: 'Room', value: room }] : []),
    { label: 'Cost', value: formatCost(event.cost, event.is_free) },
  ]

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-4 py-7 sm:px-6">
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <EventPoster src={event.poster_url} title={event.title} className="shadow-hard-lg" />

        <section className="overflow-hidden rounded-xl border-2 border-foreground bg-card shadow-hard-lg">
          <div className="flex items-center justify-between gap-3 border-b-2 border-foreground bg-brand-pink px-4 py-2.5 text-ink">
            <Link to="/events" className="text-eyebrow hover:underline">
              ← All events
            </Link>
            <span className="text-eyebrow">Event</span>
          </div>

          <div className="flex flex-col gap-5 p-5">
            {event.status === 'cancelled' && (
              <div
                role="alert"
                className="rounded-lg border-2 border-foreground bg-brand-red px-4 py-3 text-ink shadow-hard"
              >
                <p className="text-eyebrow">Event cancelled</p>
                <p className="mt-1 text-sm">This event has been cancelled by its organizers.</p>
              </div>
            )}

            <div className="flex flex-wrap gap-1.5">
              <EventStatusBadge isHappeningNow={event.is_happening_now} status={event.status} />
              <Badge variant={event.is_free ? 'mint' : 'default'}>{formatCost(event.cost, event.is_free)}</Badge>
            </div>

            <div>
              <h1 className="text-display text-[clamp(36px,4.5vw,56px)] leading-[0.95] text-pretty">{event.title}</h1>
              <p className="mt-2 text-muted-foreground">
                {event.club ? (
                  <>
                    Hosted by{' '}
                    <Link to={`/clubs/${event.club.id}`} className="text-link text-foreground">
                      {event.club.name}
                    </Link>
                  </>
                ) : (
                  'Posted by a student'
                )}
              </p>
            </div>

            <dl className="grid grid-cols-2 gap-x-5 gap-y-3 border-y-2 border-foreground py-4">
              {details.map((item) => (
                <div key={item.label} className="min-w-0">
                  <dt className="text-eyebrow text-muted-foreground">{item.label}</dt>
                  <dd className="font-semibold break-words">
                    {item.label === 'Where' ? (
                      <BuildingLabel name={event.building_name} fallback={event.location_text} />
                    ) : (
                      item.value
                    )}
                  </dd>
                </div>
              ))}
            </dl>

            {/* AT-1.1A: these rows only exist when the organizer set them. */}
            {(event.free_food || whatToBring) && (
              <ul className="flex flex-col gap-2">
                {event.free_food && (
                  <li className="flex items-center gap-2">
                    <Badge variant="mint">Free food</Badge>
                    <span>Free food provided</span>
                  </li>
                )}
                {whatToBring && (
                  <li className="flex items-center gap-2">
                    <Badge variant="lavender">Bring</Badge>
                    <span>What to bring: {whatToBring}</span>
                  </li>
                )}
              </ul>
            )}

            {description && <p className="leading-relaxed whitespace-pre-line">{description}</p>}

            <div className="font-display text-5xl leading-none">
              {event.attendee_count} <span className="text-2xl">going</span>
            </div>

            <div className="flex flex-col gap-2">
              {canRsvp && (
                <Button
                  className="w-full justify-between"
                  disabled={
                    signingUp ||
                    currentAttendance === null ||
                    currentAttendance.status === 'error' ||
                    (currentAttendance.status === 'loaded' && currentAttendance.attending)
                  }
                  onClick={() => void handleSignUp()}
                >
                  {signingUp
                    ? 'Saving RSVP…'
                    : currentAttendance?.status === 'loaded' && currentAttendance.attending
                      ? "You're going"
                      : "I'm Going"}
                  <span className="text-lg leading-none">✓</span>
                </Button>
              )}
              {currentAttendance?.status === 'error' && (
                <div role="alert" className="flex items-center justify-between gap-3 text-sm text-destructive">
                  <span>Couldn’t check your RSVP status.</span>
                  <Button variant="outline" size="sm" onClick={() => setAttendanceAttempt((n) => n + 1)}>
                    Retry
                  </Button>
                </div>
              )}
              {onMap && (
                <Button className="w-full justify-between" render={<Link to={`/dashboard?event=${event.id}`} />}>
                  View on map <span className="text-lg leading-none">↗</span>
                </Button>
              )}
              <Button variant="outline" className="w-full justify-between" render={<Link to="/events" />}>
                All events <span className="text-lg leading-none">↗</span>
              </Button>
            </div>

            {event.can_manage && <ManagerActions event={event} onChange={onChange} hasEnded={hasEnded} />}
          </div>
        </section>
      </div>
    </div>
  )
}

/** Club admins only (can_manage). Edit opens the B4 form; Publish and
 * Cancel call the backend straight away. */
function ManagerActions({
  event,
  onChange,
  hasEnded,
}: {
  event: EventDetail
  onChange: (event: EventDetail) => void
  hasEnded: boolean
}) {
  const [busy, setBusy] = useState(false)
  const [confirmCancel, setConfirmCancel] = useState(false)

  const run = async (action: () => Promise<EventDetail>, success: string, failure: string) => {
    setBusy(true)
    try {
      onChange(await action())
      toast.success(success)
    } catch (error) {
      toast.error(apiErrorMessage(error, failure))
    } finally {
      setBusy(false)
      setConfirmCancel(false)
    }
  }

  return (
    <div className="flex flex-col gap-2 rounded-lg border-2 border-foreground bg-brand-yellow/30 p-3">
      <p className="text-eyebrow">You manage this event</p>
      <div className="flex flex-wrap gap-2">
        {event.club === null ? (
          // A student-posted event: a general admin can cancel or re-publish
          // it, but nobody edits it (the backend answers 409).
          <span className="self-center text-xs text-muted-foreground">Student posts can’t be edited.</span>
        ) : !hasEnded ? (
          <Button variant="outline" size="sm" render={<Link to={`/events/${event.id}/edit`} />}>
            Edit
          </Button>
        ) : (
          <span className="self-center text-xs text-muted-foreground">Ended events can’t be edited.</span>
        )}
        {/* The backend refuses to publish an event that has already ended (409). */}
        {event.status !== 'published' && (
          <Button
            size="sm"
            disabled={busy}
            onClick={() => run(() => publishEvent(event.id), 'Published', "Couldn't publish the event")}
          >
            Publish
          </Button>
        )}
        {event.status !== 'cancelled' && (
          <Button variant="destructive" size="sm" disabled={busy} onClick={() => setConfirmCancel(true)}>
            Cancel event
          </Button>
        )}
      </div>

      <AlertDialog
        open={confirmCancel}
        onOpenChange={(open) => {
          if (!open && !busy) setConfirmCancel(false)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel this event?</AlertDialogTitle>
            <AlertDialogDescription>
              "{event.title}" will disappear from the events list and the map. You can publish it again later.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Keep it</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={busy}
              onClick={() => run(() => cancelEvent(event.id), 'Event cancelled', "Couldn't cancel the event")}
            >
              Cancel event
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

function DetailSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading event"
      className="mx-auto grid w-full max-w-[1200px] items-start gap-6 px-4 py-7 sm:px-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]"
    >
      <Skeleton className="aspect-video w-full rounded-xl" />
      <div className="flex flex-col gap-4 rounded-xl border-2 border-foreground bg-card p-5 shadow-hard-lg">
        <Skeleton className="h-6 w-32" />
        <Skeleton className="h-12 w-4/5" />
        <Skeleton className="h-4 w-1/2" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
    </div>
  )
}
