// Owner: Mir Shabab Hasnat. The dashboard side panel's default view: today's
// headline, the live / upcoming / open-issue counters and the visible items
// grouped into Happening now, Upcoming events and Open incidents.
import { format, parseISO } from 'date-fns'
import { Building2Icon } from 'lucide-react'
import { BuildingLabel } from '@/components/building-label'
import { Skeleton } from '@/components/ui/skeleton'
import { formatEventDay } from '@/features/events/format'
import { RESOLUTION_STEPS, SEVERITY_LABEL } from '@/features/incidents/severity'
import { BUILDING_ICONS_BY_CODE } from '@/lib/building-icons'
import type { Building } from '@/types/building'
import { cn } from '@/lib/utils'
import { isOpen, matchesBuildingSearch, type DashboardItem } from './items'

const PRIORITY_BG = { low: 'bg-brand-mint', medium: 'bg-brand-yellow', high: 'bg-brand-red' } as const

function statusLabel(status: string) {
  return RESOLUTION_STEPS.find((s) => s.value === status)?.label ?? status
}

type Row = {
  title: string
  sub: string
  buildingName: string | null
  location: string | null
  badge: string
  badgeClass: string
  square: boolean
  fill: string
}

function rowFor(item: DashboardItem, selected: boolean): Row {
  if (item.kind === 'event') {
    const e = item.event
    const live = e.is_happening_now
    const today = format(parseISO(e.start_time), 'yyyy-MM-dd') === format(new Date(), 'yyyy-MM-dd')
    return {
      title: e.title,
      sub: e.club?.name ?? 'Posted by a student',
      buildingName: e.building_name,
      location: e.location_text,
      badge: live
        ? `Til ${format(parseISO(e.end_time), 'h:mm a')}`
        : today
          ? format(parseISO(e.start_time), 'h:mm a')
          : formatEventDay(e.start_time).split(',')[0]!,
      badgeClass: live ? 'bg-brand-mint' : 'bg-card',
      square: false,
      fill: selected ? 'bg-brand-yellow' : live ? 'bg-brand-mint' : 'bg-brand-pink',
    }
  }
  const i = item.incident
  return {
    title: i.category,
    sub: statusLabel(i.resolution_status),
    buildingName: i.building_name,
    location: i.location_text ?? 'On the map',
    badge: SEVERITY_LABEL[i.severity],
    badgeClass: PRIORITY_BG[i.severity],
    square: true,
    fill: selected ? 'bg-brand-yellow' : 'bg-brand-orange',
  }
}

type ActivityListProps = {
  /** Every loaded item, for the counters. */
  all: DashboardItem[]
  /** The items passing the current filter + search. */
  visible: DashboardItem[]
  loading: boolean
  error: boolean
  query: string
  buildings: Building[]
  selectedKey: string | null
  selectedBuildingId: number | null
  onSelect: (key: string) => void
  onSelectBuilding: (id: number) => void
  onHover: (key: string | null) => void
  onRetry: () => void
}

export function ActivityList(props: ActivityListProps) {
  const {
    all,
    visible,
    loading,
    error,
    query,
    buildings,
    selectedKey,
    selectedBuildingId,
    onSelect,
    onSelectBuilding,
    onHover,
    onRetry,
  } = props

  const liveCount = all.filter((i) => i.kind === 'event' && i.event.is_happening_now).length
  const upCount = all.filter((i) => i.kind === 'event' && !i.event.is_happening_now).length
  const openCount = all.filter((i) => i.kind === 'incident' && isOpen(i.incident)).length

  const sections = [
    { title: 'Happening now', color: 'bg-brand-mint', items: visible.filter((i) => i.kind === 'event' && i.event.is_happening_now) },
    { title: 'Upcoming events', color: 'bg-brand-pink', items: visible.filter((i) => i.kind === 'event' && !i.event.is_happening_now) },
    { title: 'Open incidents', color: 'bg-brand-orange', items: visible.filter((i) => i.kind === 'incident') },
  ].filter((s) => s.items.length > 0)
  const matchingBuildings = buildings.filter((building) => matchesBuildingSearch(building, query))

  return (
    <>
      <div className="border-b-2 border-foreground p-[18px] pb-4">
        <div className="text-eyebrow">{format(new Date(), 'EEE, MMM d')} · Main campus</div>
        <h1 className="text-display mt-1.5 text-[40px] leading-[.95]">Around campus now.</h1>
        <div className="mt-3.5 grid grid-cols-3 overflow-hidden rounded-md border-2 border-foreground text-ink">
          {[
            { n: liveCount, label: 'Live now', className: 'bg-brand-mint border-r-2 border-foreground' },
            { n: upCount, label: 'Upcoming', className: 'bg-brand-pink border-r-2 border-foreground' },
            { n: openCount, label: 'Open issues', className: 'bg-brand-orange' },
          ].map((stat) => (
            <div key={stat.label} className={cn('px-2.5 py-2', stat.className)}>
              <div className="text-display text-[26px] leading-none">{loading ? '–' : stat.n}</div>
              <div className="font-mono text-[10px] uppercase">{stat.label}</div>
            </div>
          ))}
        </div>
      </div>

      {loading && (
        <div className="flex flex-col gap-3 p-[18px]">
          {[0, 1, 2, 3].map((n) => (
            <Skeleton key={n} className="h-12 w-full" />
          ))}
        </div>
      )}

      {error && (
        <div className="flex flex-col items-start gap-2 p-[18px]">
          <p className="text-eyebrow">Couldn't load campus activity.</p>
          <button type="button" onClick={onRetry} className="text-[15px] underline">
            Try again
          </button>
        </div>
      )}

      {!loading &&
        !error &&
        matchingBuildings.length > 0 && (
          <section>
            <div className="flex items-center gap-2 border-b-2 border-foreground bg-background px-[18px] py-2.5">
              <span className="size-3 rounded-full border-2 border-ink bg-brand-lavender" />
              <h2 className="text-eyebrow flex-1 font-medium">Buildings</h2>
              <span className="font-mono text-xs">{matchingBuildings.length}</span>
            </div>
            {matchingBuildings.map((building) => {
              const Icon = (building.code && BUILDING_ICONS_BY_CODE[building.code]) || Building2Icon
              return (
                <button
                  key={building.id}
                  type="button"
                  aria-pressed={selectedBuildingId === building.id}
                  onClick={() => onSelectBuilding(building.id)}
                  className={cn(
                    'flex w-full items-center gap-3 border-b border-line px-[18px] py-3 text-left hover:bg-accent',
                    selectedBuildingId === building.id && 'bg-brand-yellow/40',
                  )}
                >
                  <span className="grid size-[30px] shrink-0 place-items-center rounded-full border-2 border-ink bg-brand-lavender text-ink">
                    <Icon aria-hidden="true" className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-bold">{building.name}</span>
                    {building.code && (
                      <span className="block font-mono text-[11px] text-muted-foreground">{building.code}</span>
                    )}
                  </span>
                  <span className="text-eyebrow text-muted-foreground">Building</span>
                </button>
              )
            })}
          </section>
        )}

      {!loading &&
        !error &&
        sections.map((section) => (
          <section key={section.title}>
            <div className="flex items-center gap-2 border-b-2 border-foreground bg-background px-[18px] py-2.5">
              <span className={cn('size-3 rounded-[3px] border-2 border-ink', section.color)} />
              <h2 className="text-eyebrow flex-1 font-medium">{section.title}</h2>
              <span className="font-mono text-xs">{section.items.length}</span>
            </div>
            {section.items.map((item) => {
              const row = rowFor(item, item.key === selectedKey)
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => onSelect(item.key)}
                  onMouseEnter={() => onHover(item.key)}
                  onMouseLeave={() => onHover(null)}
                  className="flex w-full items-center gap-3 border-b border-line px-[18px] py-3 text-left hover:bg-accent"
                >
                  <span
                    className={cn(
                      'grid size-[30px] shrink-0 place-items-center border-2 border-ink font-mono text-[13px] font-medium text-ink',
                      row.square ? 'rounded-[4px]' : 'rounded-full',
                      row.fill,
                    )}
                  >
                    {row.square ? '!' : 'E'}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-bold">{row.title}</span>
                    <span className="mt-px flex min-w-0 items-center gap-1 truncate text-[13px] text-muted-foreground [&_svg]:size-3.5">
                      <BuildingLabel name={row.buildingName} fallback={row.location} />
                      <span className="shrink-0">·</span>
                      <span className="truncate">{row.sub}</span>
                    </span>
                  </span>
                  <span
                    className={cn(
                      'shrink-0 rounded-full border-[1.5px] border-ink px-2 py-0.5 font-mono text-[10px] whitespace-nowrap text-ink uppercase',
                      row.badgeClass,
                    )}
                  >
                    {row.badge}
                  </span>
                </button>
              )
            })}
          </section>
        ))}

      {!loading && !error && sections.length === 0 && matchingBuildings.length === 0 && (
        <p className="text-eyebrow p-[18px]">{query.trim() ? `Nothing matches “${query.trim()}”` : 'Nothing on the map right now'}</p>
      )}
    </>
  )
}
