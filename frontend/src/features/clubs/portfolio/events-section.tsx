// Owner: Muhammad Abeed Hassan. Upcoming events as cards. Executives see New
// event, and a "⋯" menu on each card with Edit and Cancel event.
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { format, parseISO } from 'date-fns'
import { ArrowRight, Ban, ChevronDown, ChevronUp, ImagePlus, MapPin, Pencil, Plus } from 'lucide-react'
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
import { errorMessage } from '@/features/clubs/api'
import { CardMenu } from '@/features/clubs/portfolio/card-menu'
import type { PortfolioEvent } from '@/features/clubs/portfolio/types'
import { cancelEvent } from '@/features/events/api'
import { EventPoster } from '@/features/events/components/event-poster'
import { formatEventDay, formatEventTime } from '@/features/events/format'
import { cn } from '@/lib/utils'

/** Cards shown before "See all events". 3 = one row on desktop. */
const PREVIEW_COUNT = 3
/** How often the page re-checks which events are live, so a card turns
 * "Happening now" when its event starts without a reload. */
const LIVE_TICK_MS = 30_000

/** Live = started and not ended yet (same rule as the dashboard's "Live
 * now"). Cancelled events are never live. */
function isLive(event: PortfolioEvent, now: number): boolean {
  return (
    event.status !== 'cancelled' &&
    parseISO(event.start_time).getTime() <= now &&
    (event.end_time === null || now < parseISO(event.end_time).getTime())
  )
}

/** Clock that ticks every LIVE_TICK_MS (one timer for the whole section). */
function useNow(): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), LIVE_TICK_MS)
    return () => window.clearInterval(id)
  }, [])
  return now
}

export function EventsSection({
  clubId,
  events,
  canEdit,
  onCancelled,
  onAddPhotos,
}: {
  clubId: number
  events: PortfolioEvent[]
  /** This club's executives only (from the backend's can_edit). */
  canEdit: boolean
  onCancelled: (eventId: number) => void
  /** Opens the upload window with this event already picked. */
  onAddPhotos: (event: PortfolioEvent) => void
}) {
  // Plan decision: "See all events" expands this section in place (no new
  // page), and every card here already belongs to this club.
  const [expanded, setExpanded] = useState(false)
  const [toCancel, setToCancel] = useState<PortfolioEvent | null>(null)
  const [cancelling, setCancelling] = useState(false)
  const now = useNow()
  // Live events first (they're what's happening right now), then the rest
  // in start-time order as the API sent them. Array.sort is stable, so that
  // order is kept within each group.
  const ordered = [...events].sort((a, b) => Number(isLive(b, now)) - Number(isLive(a, now)))
  const shown = expanded ? ordered : ordered.slice(0, PREVIEW_COUNT)

  const confirmCancel = async () => {
    if (!toCancel || cancelling) return
    setCancelling(true)
    try {
      // Reuses the existing events cancel action (Borhan's endpoint) instead
      // of a club-page copy, so cancelling works the same from both places.
      await cancelEvent(toCancel.id)
      onCancelled(toCancel.id)
      toast.success(`${toCancel.title} was cancelled.`)
      setToCancel(null)
    } catch (error) {
      toast.error(errorMessage(error, 'Could not cancel this event. Please try again.'))
    } finally {
      setCancelling(false)
    }
  }

  return (
    <section aria-labelledby="events-heading" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="events-heading" className="text-display text-3xl">
          Upcoming events
        </h2>
        {canEdit && (
          // Reuses the existing event form; ?club= pre-selects this club.
          <Button size="sm" variant="secondary" render={<Link to={`/events/new?club=${clubId}`} />}>
            <Plus aria-hidden="true" />
            New event
          </Button>
        )}
      </div>

      {events.length === 0 ? (
        <p className="rounded-xl border-2 border-dashed border-foreground px-5 py-8 text-center font-mono text-xs uppercase text-muted-foreground">
          No upcoming events
        </p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((event) => (
            <EventCard
              key={event.id}
              event={event}
              live={isLive(event, now)}
              canEdit={canEdit}
              onCancel={() => setToCancel(event)}
              onAddPhotos={() => onAddPhotos(event)}
            />
          ))}
        </ul>
      )}

      {events.length > PREVIEW_COUNT && (
        <Button variant="outline" size="sm" className="self-center" onClick={() => setExpanded((v) => !v)} aria-expanded={expanded}>
          {expanded ? <ChevronUp aria-hidden="true" /> : <ChevronDown aria-hidden="true" />}
          {expanded ? 'Show fewer' : `See all ${events.length} events`}
        </Button>
      )}

      <AlertDialog open={toCancel !== null} onOpenChange={(open) => !open && !cancelling && setToCancel(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel this event?</AlertDialogTitle>
            <AlertDialogDescription>
              {toCancel?.title} stays on the page crossed out, so people who planned to go see it's off. This can't be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={cancelling}>Keep event</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={confirmCancel} disabled={cancelling}>
              {cancelling ? 'Cancelling…' : 'Cancel event'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  )
}

function EventCard({
  event,
  live,
  canEdit,
  onCancel,
  onAddPhotos,
}: {
  event: PortfolioEvent
  /** Happening right now: mint badge + mint frame. */
  live: boolean
  canEdit: boolean
  onCancel: () => void
  onAddPhotos: () => void
}) {
  const navigate = useNavigate()
  const start = parseISO(event.start_time)
  const cancelled = event.status === 'cancelled'

  return (
    <li
      className={cn(
        'relative flex flex-col gap-3 overflow-hidden rounded-xl border-2 border-foreground bg-card shadow-hard transition-transform hover:-translate-y-0.5',
        // Cancelled events stay (plan decision) but are visibly dimmed.
        cancelled && 'opacity-70',
        // Mint = "live now" in the design system (dashboard uses it too).
        live && 'border-brand-mint ring-2 ring-brand-mint',
      )}
    >
      {live && (
        // On the photo, top-left, so it's the first thing you see.
        <span className="absolute top-2 left-2 z-10">
          <HappeningNow />
        </span>
      )}
      {/* Reuses the events feature's poster (hatched placeholder when there's
          no image or it fails to load). image_url is the club's own photo of
          the event if one is tagged, else the event poster. */}
      <EventPoster src={event.image_url} title={event.title} className="rounded-none border-0 border-b-2" />
      {canEdit && !cancelled && (
        <CardMenu
          label={`Options for ${event.title}`}
          // z-10: stays clickable above the card-wide link below.
          className="absolute top-2 right-2 z-10"
          actions={[
            // Reuses the existing event form (Borhan's), so there's one way
            // to edit an event in the whole app.
            { label: 'Edit event', icon: Pencil, onSelect: () => navigate(`/events/${event.id}/edit`) },
            // Cancel, not delete: the events API has no delete, and the plan
            // keeps cancelled events visible (crossed out) so people who
            // planned to go find out it's off.
            { label: 'Cancel event', icon: Ban, onSelect: onCancel, destructive: true },
          ]}
        />
      )}
      <div className="flex flex-col gap-3 px-4 pb-4">
      <div className="flex items-start gap-3">
        {/* Big day number = scannable at a glance, like a wall calendar. Pink
            block because pink means "events, upcoming" in the design system
            (pink text on cream would be too low-contrast to read). */}
        <span
          className={cn(
            'text-display flex size-14 shrink-0 items-center justify-center rounded-sm border-2 border-foreground text-4xl leading-none text-ink',
            cancelled ? 'bg-muted' : 'bg-brand-pink',
          )}
        >
          {format(start, 'dd')}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className={cn('text-lg font-semibold leading-snug', cancelled && 'line-through')}>
            {/* Whole card is clickable (Abeed, 2026-11-25): the title link is
                stretched over the card with after:inset-0, so there's one
                real link for screen readers and keyboards, not a link
                wrapping the menu and buttons (invalid nesting). */}
            <Link to={`/events/${event.id}`} className="after:absolute after:inset-0 hover:underline">
              {event.title}
            </Link>
          </h3>
          {/* Readable date: normal-case, larger, full contrast (was 11px
              grey mono caps), e.g. "Tue, Nov 24 · 10:51 PM–2:51 AM". */}
          <p className="mt-1 text-sm font-medium text-foreground/85">
            {formatEventDay(event.start_time)}
            {event.end_time && ` · ${formatEventTime(event.start_time, event.end_time)}`}
          </p>
        </div>
        {cancelled && <Badge variant="red">Cancelled</Badge>}
      </div>

      {event.location_text && (
        <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <MapPin aria-hidden="true" className="size-4 shrink-0" />
          <span className="truncate">{event.location_text}</span>
        </p>
      )}

      <div className="mt-auto flex flex-wrap gap-2">
        {/* "I'm going" lives on the event page, so we link there instead of
            duplicating RSVP here (plan decision). */}
        <Button size="sm" variant="outline" className="relative z-10" render={<Link to={`/events/${event.id}`} />}>
          View event
          <ArrowRight aria-hidden="true" />
        </Button>
        {live && canEdit && (
          // Executives only, only while it's happening: post photos from the
          // event as it goes, already tagged to it (no need to pick it from
          // the list). relative z-10 keeps it above the card-wide link.
          <Button size="sm" variant="secondary" className="relative z-10 bg-brand-mint hover:bg-brand-mint/80" onClick={onAddPhotos}>
            <ImagePlus aria-hidden="true" />
            Add photos
          </Button>
        )}
      </div>
      </div>
    </li>
  )
}

/** Mint "Happening now" pill with a gently pulsing dot (Abeed, 2026-11-25).
 * Only the dot pulses, not the text, so it draws the eye without being
 * hard to read. The pulse turns off for people who ask their system for
 * reduced motion. */
function HappeningNow() {
  return (
    <span className="inline-flex items-center gap-2 rounded-full border-2 border-foreground bg-brand-mint px-3 py-1 text-xs font-semibold text-ink uppercase shadow-hard-sm">
      <span className="relative flex size-2.5" aria-hidden="true">
        <span className="absolute inline-flex size-full animate-ping rounded-full bg-ink/60 motion-reduce:animate-none" />
        <span className="relative inline-flex size-2.5 rounded-full bg-ink" />
      </span>
      Happening now
    </span>
  )
}
