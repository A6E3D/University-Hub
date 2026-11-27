// Owner: Mir Shabab Hasnat. Floating controls over the dashboard map: the
// filter chips (top left) and the legend (bottom right, wide screens only).
import { cn } from '@/lib/utils'
import { FILTERS, type DashboardFilter } from './items'

type FilterChipsProps = {
  value: DashboardFilter
  onChange: (f: DashboardFilter) => void
  heat: boolean
  onHeatChange: (on: boolean) => void
}

export function FilterChips({ value, onChange, heat, onHeatChange }: FilterChipsProps) {
  return (
    <div className="absolute top-4 left-4 z-[1000] flex max-w-[calc(100%-5rem)] flex-wrap gap-1.5">
      {FILTERS.map((filter) => {
        const active = filter.value === value
        return (
          <button
            key={filter.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(filter.value)}
            className={cn(
              'flex items-center gap-2 rounded-full border-2 border-foreground px-3.5 py-1.5 text-sm font-semibold whitespace-nowrap shadow-hard',
              active ? 'bg-foreground text-background' : 'bg-card text-foreground hover:bg-accent',
            )}
          >
            <span className={cn('size-[11px] rounded-[3px] border-[1.5px] border-ink', filter.dot)} />
            {filter.label}
          </button>
        )
      })}
      {/* Not a filter: heat from "Incident now" + "Activity now" signals on top of whatever's shown. */}
      <button
        type="button"
        aria-pressed={heat}
        onClick={() => onHeatChange(!heat)}
        className={cn(
          'flex items-center gap-2 rounded-full border-2 border-foreground px-3.5 py-1.5 text-sm font-semibold whitespace-nowrap shadow-hard',
          heat ? 'bg-brand-yellow text-ink' : 'bg-card text-foreground hover:bg-accent',
        )}
      >
        {/* Both heat layers: incident now (mint -> red) and activity now (lavender). */}
        <span className="flex -space-x-1" aria-hidden>
          <span className="size-[11px] rounded-full border-[1.5px] border-ink bg-[linear-gradient(90deg,var(--brand-mint),var(--brand-yellow),var(--brand-orange),var(--brand-red))]" />
          <span className="size-[11px] rounded-full border-[1.5px] border-ink bg-brand-lavender" />
        </span>
        Heat map {heat ? 'on' : 'off'}
      </button>
    </div>
  )
}

const LEGEND = [
  { label: 'Live now', className: 'rounded-full bg-brand-mint' },
  { label: 'Upcoming', className: 'rounded-full bg-brand-pink' },
  { label: 'Incident', className: 'rounded-[3px] bg-brand-orange' },
  // Not a pin: "Activity now" signals, on the lavender heat layer and label counts.
  { label: 'Activity', className: 'rounded-full bg-brand-lavender' },
  { label: 'Selected', className: 'rounded-[3px] bg-brand-yellow' },
]

// Heat map mode hides the pins, so the legend shows the two heat layers instead.
const HEAT_LEGEND = [
  {
    label: 'Incident now',
    className:
      'rounded-full bg-[linear-gradient(90deg,var(--brand-mint),var(--brand-yellow),var(--brand-orange),var(--brand-red))]',
  },
  { label: 'Activity now', className: 'rounded-full bg-brand-lavender' },
]

// Bottom right, just left of Leaflet's zoom buttons (Abeed, 2026-11-26).
// It used to sit top right, right under the account menu, so opening the
// menu covered it. right-[56px] = the zoom column (10px margin + 34px
// buttons) + a 12px gap; bottom-6 lines it up with the zoom buttons, above
// the map attribution.
export function MapLegend({ heat = false }: { heat?: boolean }) {
  return (
    <div className="absolute right-[56px] bottom-6 z-[1000] hidden overflow-hidden rounded-lg border-2 border-foreground bg-card text-sm shadow-hard xl:block">
      <div className="text-eyebrow border-b-2 border-foreground px-3 py-1.5">Legend</div>
      <div className="flex flex-col gap-1.5 px-3 py-2.5">
        {(heat ? HEAT_LEGEND : LEGEND).map((row) => (
          <div key={row.label} className="flex items-center gap-2">
            <span className={cn('size-3.5 border-2 border-ink', row.className)} />
            {row.label}
          </div>
        ))}
      </div>
    </div>
  )
}
