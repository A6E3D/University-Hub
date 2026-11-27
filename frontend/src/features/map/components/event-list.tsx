// Owner: Borhan Uddin (B6). The sidebar's default view: header, stat strip and
// the "Happening now" / "Upcoming events" sections (design screen 01).
import { format, isToday, parseISO } from 'date-fns'
import { RefreshCwIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import type { MapEventPin } from '@/features/map/types'
import { type When, WHEN_OPTIONS } from '@/features/map/when'
import { cn } from '@/lib/utils'

type EventListProps = {
  pins: MapEventPin[] | null
  error: string | null
  when: When
  onWhenChange: (when: When) => void
  /** A request is in flight (refresh, filter change or first load). */
  refreshing: boolean
  onRefresh: () => void
  onSelect: (id: number) => void
  onHover: (id: number | null) => void
}

export function EventList({
  pins,
  error,
  when,
  onWhenChange,
  refreshing,
  onRefresh,
  onSelect,
  onHover,
}: EventListProps) {
  const live = pins?.filter((pin) => pin.is_happening_now) ?? []
  const upcoming = pins?.filter((pin) => !pin.is_happening_now) ?? []

  return (
    <div className="flex flex-col gap-5 p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-eyebrow text-muted-foreground">{format(new Date(), 'EEEE, MMM d')}</p>
          <h1 className="text-display mt-1 text-[40px] leading-[0.95]">Around campus now.</h1>
        </div>
        <Button
          variant="outline"
          size="icon-sm"
          onClick={onRefresh}
          disabled={refreshing}
          aria-label={refreshing ? 'Refreshing events' : 'Refresh events'}
          title="Refresh"
        >
          <RefreshCwIcon className={cn(refreshing && 'animate-spin')} />
        </Button>
      </div>

      <ToggleGroup
        aria-label="Show events for"
        value={[when]}
        onValueChange={(value: string[]) => {
          // Single choice: the last pressed item wins, and pressing the
          // active one again (which would empty the group) is ignored.
          const next = value[value.length - 1] as When | undefined
          if (next && next !== when) onWhenChange(next)
        }}
        className="flex-wrap"
      >
        {WHEN_OPTIONS.map((option) => (
          <ToggleGroupItem key={option.value} value={option.value} variant="outline" size="sm">
            {option.label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>

      <div className="grid grid-cols-2 overflow-hidden rounded-lg border-2 border-foreground text-ink">
        <Stat className="bg-brand-mint" count={pins ? live.length : null} label="Live now" />
        <Stat className="border-l-2 border-foreground bg-brand-pink" count={pins ? upcoming.length : null} label="Upcoming" />
      </div>

      {error && !pins ? (
        <div role="alert" className="flex flex-col items-start gap-3">
          <p className="text-eyebrow text-destructive">{error}</p>
          <Button variant="outline" size="sm" onClick={onRefresh}>
            Retry
          </Button>
        </div>
      ) : pins === null ? (
        <div aria-busy="true" aria-label="Loading events" className="flex flex-col gap-2">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
      ) : (
        <>
          <Section title="Happening now" swatch="bg-brand-mint" pins={live} onSelect={onSelect} onHover={onHover} />
          <Section title="Upcoming events" swatch="bg-brand-pink" pins={upcoming} onSelect={onSelect} onHover={onHover} />
        </>
      )}
    </div>
  )
}

function Stat({ className, count, label }: { className: string; count: number | null; label: string }) {
  return (
    <div className={cn('flex flex-col gap-1 px-4 py-3', className)}>
      <span className="font-display text-4xl leading-none">{count ?? '–'}</span>
      <span className="text-eyebrow">{label}</span>
    </div>
  )
}

type SectionProps = {
  title: string
  swatch: string
  pins: MapEventPin[]
  onSelect: (id: number) => void
  onHover: (id: number | null) => void
}

function Section({ title, swatch, pins, onSelect, onHover }: SectionProps) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="flex items-center gap-2 text-eyebrow">
        <span className={cn('size-3 border-2 border-foreground', swatch)} aria-hidden />
        {title}
        <span className="ml-auto text-muted-foreground">{pins.length}</span>
      </h2>
      {pins.length === 0 ? (
        <p className="text-eyebrow text-muted-foreground">Nothing here right now</p>
      ) : (
        <ul className="flex flex-col">
          {pins.map((pin) => (
            <li key={pin.id}>
              <button
                type="button"
                onClick={() => onSelect(pin.id)}
                onMouseEnter={() => onHover(pin.id)}
                onMouseLeave={() => onHover(null)}
                onFocus={() => onHover(pin.id)}
                onBlur={() => onHover(null)}
                className="flex w-full items-center gap-3 border-b border-line py-2.5 text-left hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
              >
                <span
                  aria-hidden
                  className={cn(
                    'grid size-8 shrink-0 place-items-center rounded-full border-2 border-ink font-mono text-xs text-ink',
                    pin.is_happening_now ? 'bg-brand-mint' : 'bg-brand-pink',
                  )}
                >
                  E
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold">{pin.title}</span>
                  <span className="block truncate text-sm text-muted-foreground">
                    {pin.building_name ?? pin.location_text} · {pin.club?.name ?? 'Student event'}
                  </span>
                </span>
                <span className="shrink-0 rounded-full border-[1.5px] border-foreground px-2 py-0.5 font-mono text-[11px] uppercase">
                  {timePill(pin)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/** "Until 4:00 PM" while live, "3:00 PM" later today, "Thu 3:00 PM" after. */
function timePill(pin: MapEventPin): string {
  if (pin.is_happening_now) return `Until ${format(parseISO(pin.end_time), 'h:mm a')}`
  const start = parseISO(pin.start_time)
  return format(start, isToday(start) ? 'h:mm a' : 'EEE h:mm a')
}
