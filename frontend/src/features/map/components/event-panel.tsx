// Owner: Borhan Uddin (B7). The sidebar's detail view for the selected pin
// (design "detail panel", docs/team-plan.md §6.3).
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { EventStatusBadge } from '@/features/events/components/event-status-badge'
import { formatEventDay, formatEventTime } from '@/features/events/format'
import type { MapEventPin } from '@/features/map/types'
import { cn } from '@/lib/utils'

// Rough cut-off for showing "Show more": a 4-line clamp at the panel's width
// fits about this many characters. Measuring the DOM would be exact but needs
// a resize observer for a cosmetic toggle.
const LONG_DESCRIPTION = 220

type EventPanelProps = {
  pin: MapEventPin
  onBack: () => void
  onMove: () => void
  /** True while a pin (this or another) is being moved. */
  moving: boolean
}

export function EventPanel({ pin, onBack, onMove, moving }: EventPanelProps) {
  const [expanded, setExpanded] = useState(false)
  const description = pin.description.trim()
  const long = description.length > LONG_DESCRIPTION || description.split('\n').length > 4
  // "Room" is the free-text location when it adds something to the building.
  const room = pin.building_name && pin.location_text !== pin.building_name ? pin.location_text : null

  const details = [
    { label: 'When', value: formatEventDay(pin.start_time) },
    { label: 'Time', value: formatEventTime(pin.start_time, pin.end_time) },
    { label: 'Where', value: pin.building_name ?? pin.location_text },
    ...(room ? [{ label: 'Room', value: room }] : []),
  ]

  return (
    <div className="flex flex-col">
      <div
        className={cn(
          'flex items-center justify-between gap-3 border-b-2 border-foreground px-5 py-2.5 text-ink',
          pin.is_happening_now ? 'bg-brand-mint' : 'bg-brand-pink',
        )}
      >
        <button type="button" onClick={onBack} className="text-eyebrow hover:underline">
          ← All activity
        </button>
        <span className="text-eyebrow">Event</span>
      </div>

      <div className="flex flex-col gap-5 p-5">
        <div className="flex flex-wrap gap-1.5">
          <EventStatusBadge isHappeningNow={pin.is_happening_now} />
          {/* MapEventPin only says free or not, so paid events just say "Paid";
              the exact price is on the event page. */}
          <Badge variant={pin.is_free ? 'mint' : 'default'}>{pin.is_free ? 'Free' : 'Paid'}</Badge>
        </div>

        <div>
          <h2 className="text-display text-[40px] leading-[0.95] text-pretty">{pin.title}</h2>
          <p className="mt-2 text-muted-foreground">
            {pin.club ? (
              <>
                Hosted by{' '}
                <Link to={`/clubs/${pin.club.id}`} className="text-link text-foreground">
                  {pin.club.name}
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
              <dd className="font-semibold break-words">{item.value}</dd>
            </div>
          ))}
        </dl>

        {description && (
          <div className="flex flex-col items-start gap-1">
            <p className={cn('leading-relaxed whitespace-pre-line', !expanded && 'line-clamp-4')}>{description}</p>
            {long && (
              <button type="button" onClick={() => setExpanded((v) => !v)} className="text-link text-sm">
                {expanded ? 'Show less' : 'Show more'}
              </button>
            )}
          </div>
        )}

        <div className="flex flex-col gap-2">
          <Button className="w-full justify-between" render={<Link to={`/events/${pin.id}`} />}>
            View details <span className="text-lg leading-none">↗</span>
          </Button>
          {pin.can_manage && (
            <Button variant="outline" className="w-full justify-between" onClick={onMove} disabled={moving}>
              {moving ? 'Moving pin…' : 'Move pin'} <span className="text-lg leading-none">↗</span>
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
