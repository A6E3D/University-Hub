// Owner: Mir Shabab Hasnat. The dashboard side panel's event detail (design
// "01 Map dashboard", event selected). Reads GET /events/{id}; the full page
// (/events/:id, Borhan) is one click away.
import type { ReactNode } from 'react'
import { format, parseISO } from 'date-fns'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BuildingLabel } from '@/components/building-label'
import { buttonVariants } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { getEvent } from '@/features/events/api'
import { formatCost, formatEventDay, formatEventTime } from '@/features/events/format'
import type { EventCard, EventDetail } from '@/features/events/types'
import { cn } from '@/lib/utils'

type EventPanelProps = {
  /** The list's card, shown straight away while the detail loads. */
  event: EventCard
  onBack: () => void
}

export function EventPanel({ event, onBack }: EventPanelProps) {
  const [detail, setDetail] = useState<EventDetail | null>(null)

  useEffect(() => {
    let cancelled = false
    getEvent(event.id).then(
      (result) => !cancelled && setDetail(result),
      () => {}, // the card's fields are enough to show; only the description is missing
    )
    return () => {
      cancelled = true
    }
  }, [event.id])

  const live = event.is_happening_now
  const fact = (label: string, value: ReactNode) => (
    <div>
      <dt className="text-eyebrow text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-[15px] font-semibold">{value}</dd>
    </div>
  )

  return (
    <>
      <div
        className={cn(
          'flex items-center justify-between gap-2.5 border-b-2 border-foreground py-2.5 pr-3.5 pl-[18px] text-ink',
          live ? 'bg-brand-mint' : 'bg-brand-pink',
        )}
      >
        <button type="button" onClick={onBack} className="text-eyebrow font-medium hover:underline">
          ← All activity
        </button>
        <span className="text-eyebrow">Event</span>
      </div>

      <div className="flex flex-col gap-4 p-[18px]">
        {event.poster_url ? (
          <img
            src={event.poster_url}
            alt=""
            className="h-[140px] w-full rounded-md border-2 border-foreground object-cover"
          />
        ) : (
          <div className="grid h-[140px] place-items-center rounded-md border-2 border-foreground bg-[repeating-linear-gradient(135deg,var(--background)_0_10px,var(--muted)_10px_20px)] font-mono text-xs text-muted-foreground uppercase">
            event photo
          </div>
        )}

        <div>
          <div className="mb-2.5 flex flex-wrap gap-1.5">
            <span
              className={cn(
                'rounded-full border-[1.5px] border-ink px-2.5 py-0.5 font-mono text-[11px] text-ink uppercase',
                live ? 'bg-brand-mint' : 'bg-brand-pink',
              )}
            >
              {live ? 'Live now' : formatEventDay(event.start_time)}
            </span>
            <span className="rounded-full border-[1.5px] border-foreground bg-card px-2.5 py-0.5 font-mono text-[11px] uppercase">
              {formatCost(event.cost, event.is_free)}
            </span>
          </div>
          <h2 className="text-display text-[38px] leading-none text-pretty">{event.title}</h2>
          <p className="mt-1.5 text-base">
            {event.club ? (
              <>
                Hosted by <strong>{event.club.name}</strong>
              </>
            ) : (
              'Posted by a student'
            )}
          </p>
        </div>

        <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
          {fact('When', format(parseISO(event.start_time), 'EEE, MMM d'))}
          {fact('Time', formatEventTime(event.start_time, event.end_time))}
          {fact('Where', <BuildingLabel name={event.building_name} fallback="On campus" />)}
          {fact('Room', event.location_text || 'TBA')}
        </dl>

        {detail ? (
          detail.description && <p className="text-[15px] leading-normal text-pretty">{detail.description}</p>
        ) : (
          <Skeleton className="h-16 w-full" />
        )}

        <div className="flex items-center justify-between border-t-2 border-foreground pt-3">
          <div className="text-display text-[30px] leading-none">{event.attendee_count} going</div>
          {detail?.free_food && <span className="text-eyebrow">Free food</span>}
        </div>

        <Link to={`/events/${event.id}`} className={cn(buttonVariants(), 'w-full justify-between')}>
          View event <span className="text-lg leading-none">↗</span>
        </Link>
      </div>
    </>
  )
}
