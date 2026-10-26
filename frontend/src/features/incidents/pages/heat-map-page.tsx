// Owner: Mir Shabab Hasnat (S2). US-2.2A incident heat map with filters,
// laid out like reference screen 01 "Map dashboard" (docs/team-plan.md §6).
import type { HeatLatLngTuple } from 'leaflet'
import { SlidersHorizontalIcon } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CampusMap } from '@/components/map/campus-map'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { CAMPUS_ZOOM } from '@/lib/campus'
import { cn } from '@/lib/utils'
import type { Building } from '@/types/building'
import { fetchBuildings, fetchCategories, fetchHeatmap } from '../api'
import { BuildingMarkers } from '../components/building-markers'
import { BuildingSummaryCard } from '../components/building-summary-card'
import { HeatLayer } from '../components/heat-layer'
import { IncidentCard } from '../components/incident-card'
import { HeatmapFilterPanel } from '../components/heatmap-filter-panel'
import { IncidentPins, ZoomWatcher } from '../components/incident-pins'
import { filtersFromParams, filtersToParams, filtersToQuery, type HeatmapFilters, hasActiveFilters } from '../filters'
import { SEVERITIES, SEVERITY_LABEL, SEVERITY_PRESSED } from '../severity'
import type { HeatmapResponse, IncidentCategory, Severity } from '../types'

type Loaded = { key: string; data: HeatmapResponse | null; error: boolean }

const STAT_CELLS: { severity: Severity; color: string }[] = [
  { severity: 'high', color: 'bg-brand-red' },
  { severity: 'medium', color: 'bg-brand-yellow' },
  { severity: 'low', color: 'bg-brand-mint' },
]

/** What the sidebar shows instead of the filters. */
type Selection = { kind: 'incident'; id: number } | { kind: 'building'; id: number }

// Pins switch on by themselves from this zoom, until the user flips the switch.
const PINS_AUTO_ZOOM = 17

export function HeatMapPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const paramsKey = searchParams.toString()
  const filters = useMemo(() => filtersFromParams(new URLSearchParams(paramsKey)), [paramsKey])
  const query = useMemo(() => filtersToQuery(filters), [filters])

  const [categories, setCategories] = useState<IncidentCategory[]>([])
  const [buildings, setBuildings] = useState<Building[]>([])
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  // Bumped by Retry to re-run the fetch effect.
  const [attempt, setAttempt] = useState(0)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [selection, setSelection] = useState<Selection | null>(null)
  const [zoom, setZoom] = useState(CAMPUS_ZOOM)
  // null = follow the zoom level; true/false = the user's choice.
  const [pinsChoice, setPinsChoice] = useState<boolean | null>(null)
  const showPins = pinsChoice ?? zoom >= PINS_AUTO_ZOOM
  const asideRef = useRef<HTMLElement>(null)

  const select = (next: Selection) => {
    setSelection(next)
    // Below 860px the sidebar sits under the map, so bring the card into view.
    if (window.matchMedia('(max-width: 859px)').matches) {
      asideRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  useEffect(() => {
    let cancelled = false
    fetchCategories().then(
      (result) => !cancelled && setCategories(result),
      () => {}, // the filter just offers "All categories"
    )
    fetchBuildings().then(
      (result) => !cancelled && setBuildings(result),
      () => {}, // the map just has no building markers
    )
    return () => {
      cancelled = true
    }
  }, [])

  const requestKey = `${JSON.stringify(query)}#${attempt}`
  useEffect(() => {
    let cancelled = false
    fetchHeatmap(query).then(
      (data) => !cancelled && setLoaded({ key: requestKey, data, error: false }),
      () => !cancelled && setLoaded({ key: requestKey, data: null, error: true }),
    )
    return () => {
      cancelled = true
    }
  }, [query, requestKey])

  const loading = loaded?.key !== requestKey
  const error = !loading && loaded.error
  // While a new filter loads, keep showing the previous result.
  const data = loaded?.data ?? null

  const points = useMemo<HeatLatLngTuple[]>(
    () => (data?.points ?? []).map((p) => [p.latitude, p.longitude, p.weight]),
    [data],
  )
  const bySeverity = useMemo(() => {
    const counts: Record<Severity, number> = { low: 0, medium: 0, high: 0 }
    for (const point of data?.points ?? []) counts[point.severity] += 1
    return counts
  }, [data])

  const applyFilters = (next: HeatmapFilters) => {
    setSearchParams(filtersToParams(next))
    setSheetOpen(false)
  }
  const clearFilters = () => applyFilters({ categoryId: null, severity: null, range: 'all', from: null, to: null })
  const active = hasActiveFilters(filters)

  const filterPanel = (
    // Remount on every applied change so the draft starts from the URL.
    <HeatmapFilterPanel
      key={paramsKey}
      value={filters}
      categories={categories}
      onApply={applyFilters}
      onClear={clearFilters}
    />
  )

  const count = data?.count ?? 0
  const selectedBuilding =
    selection?.kind === 'building' ? (buildings.find((b) => b.id === selection.id) ?? null) : null

  return (
    <div className="flex flex-1 flex-col min-[860px]:h-[calc(100svh-4rem)] min-[860px]:flex-none min-[860px]:flex-row">
      <aside
        ref={asideRef}
        className="order-2 flex shrink-0 flex-col gap-6 border-t-2 border-foreground bg-card p-5 min-[860px]:order-1 min-[860px]:w-[390px] min-[860px]:overflow-y-auto min-[860px]:border-t-0 min-[860px]:border-r-2"
      >
        {selection?.kind === 'incident' ? (
          <IncidentCard
            key={selection.id}
            incidentId={selection.id}
            onBack={() => setSelection(null)}
            onSeverityChange={() => setAttempt((n) => n + 1)}
          />
        ) : selectedBuilding ? (
          <BuildingSummaryCard
            building={selectedBuilding}
            query={query}
            filtersActive={active}
            onBack={() => setSelection(null)}
          />
        ) : (
          <>
            <div>
              <div className="text-eyebrow">Incidents · heat map</div>
              <h1 className="text-display mt-2 text-[44px] leading-[0.92]">Spot it. Report it. Track it.</h1>
            </div>

            {/* Stat strip */}
            <div className="overflow-hidden rounded-xl border-2 border-foreground shadow-hard">
              <div className="flex items-baseline gap-3 border-b-2 border-foreground bg-brand-orange px-4 py-3 text-ink">
                {data === null && loading ? (
                  <Skeleton className="h-12 w-16 bg-ink/15" />
                ) : (
                  <span className="font-display text-[48px] leading-none">{count}</span>
                )}
                <span className="font-mono text-[12px] tracking-wide uppercase" role="status">
                  {count} matching {count === 1 ? 'incident' : 'incidents'}
                </span>
              </div>
              <div className="grid grid-cols-3">
                {STAT_CELLS.map(({ severity, color }) => (
                  <div key={severity} className={cn('border-foreground px-3 py-2.5 text-ink not-last:border-r-2', color)}>
                    <div className="font-display text-[26px] leading-none">{bySeverity[severity]}</div>
                    <div className="mt-1 font-mono text-[11px] tracking-wide uppercase">{SEVERITY_LABEL[severity]}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="hidden min-[860px]:block">{filterPanel}</div>
          </>
        )}

        <div className="mt-auto flex flex-col gap-2 border-t border-line pt-4">
          <p className="text-sm text-muted-foreground">Only reports approved by an admin appear here.</p>
          <Link to="/incidents/report" className="text-link font-mono text-[12px] uppercase">
            Report an incident ↗
          </Link>
        </div>
      </aside>

      <div className="relative order-1 h-[60svh] min-[860px]:order-2 min-[860px]:h-auto min-[860px]:flex-1">
        <CampusMap className="h-full min-h-0">
          <HeatLayer points={points} />
          <ZoomWatcher onZoom={setZoom} />
          <BuildingMarkers
            buildings={buildings}
            selectedId={selection?.kind === 'building' ? selection.id : null}
            onSelect={(id) => select({ kind: 'building', id })}
          />
          {showPins && (
            <IncidentPins
              points={data?.points ?? []}
              selectedId={selection?.kind === 'incident' ? selection.id : null}
              onSelect={(id) => select({ kind: 'incident', id })}
            />
          )}
        </CampusMap>

        {/* Top-left: severity pills (+ the mobile filter sheet button) */}
        <div className="pointer-events-none absolute top-3 left-3 z-10 flex max-w-[calc(100%-1.5rem)] flex-wrap items-start gap-2">
          <ToggleGroup
            aria-label="Severity"
            value={[filters.severity ?? 'all']}
            onValueChange={(next) => {
              if (!next[0]) return
              applyFilters({ ...filters, severity: next[0] === 'all' ? null : (next[0] as Severity) })
            }}
            className="pointer-events-auto rounded-full border-2 border-foreground bg-card p-1 shadow-hard"
            spacing={1}
          >
            <ToggleGroupItem value="all" size="sm" className="border-0">
              All
            </ToggleGroupItem>
            {SEVERITIES.map((severity) => (
              <ToggleGroupItem key={severity} value={severity} size="sm" className={cn('border-0', SEVERITY_PRESSED[severity])}>
                {SEVERITY_LABEL[severity]}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setSheetOpen(true)}
            className="pointer-events-auto h-10 shadow-hard min-[860px]:hidden"
          >
            <SlidersHorizontalIcon /> Filters{active && ' ·'}
          </Button>
        </div>

        {/* Top-right: legend */}
        <div className="absolute top-3 right-3 z-10 hidden w-44 rounded-lg border-2 border-foreground bg-card p-3 shadow-hard sm:block">
          <div className="text-eyebrow mb-2">Incident density</div>
          <div
            className="h-3 rounded-full border-[1.5px] border-foreground"
            style={{
              background:
                'linear-gradient(90deg, var(--brand-mint), var(--brand-yellow), var(--brand-orange), var(--brand-red))',
            }}
          />
          <div className="mt-1.5 flex justify-between font-mono text-[10px] text-muted-foreground uppercase">
            <span>Few · low</span>
            <span>Many · high</span>
          </div>
          <div className="mt-3 flex flex-col gap-1.5 border-t border-line pt-2.5 font-mono text-[10px] uppercase">
            <span className="flex items-center gap-2">
              <span className="size-3.5 rounded-[3px] border-2 border-ink bg-brand-orange" /> Incident
            </span>
            <span className="flex items-center gap-2">
              <span className="h-3.5 w-6 rounded-full border-2 border-ink bg-brand-lavender" /> Building · tap for counts
            </span>
          </div>
        </div>

        {/* Bottom-left: pins switch */}
        <label className="absolute bottom-3 left-3 z-10 flex cursor-pointer items-center gap-2 rounded-full border-2 border-foreground bg-card py-1 pr-1.5 pl-3 font-mono text-[11px] uppercase shadow-hard">
          Show pins
          <Switch size="sm" checked={showPins} onCheckedChange={setPinsChoice} />
        </label>

        {loading && data !== null && (
          <div className="absolute bottom-3 left-1/2 z-10 -translate-x-1/2 rounded-full border-2 border-foreground bg-card px-3 py-1 font-mono text-[11px] uppercase shadow-hard">
            Updating…
          </div>
        )}

        {/* Centre: empty / error card. The map stays rendered underneath. */}
        {(error || (!loading && count === 0)) && (
          <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center p-4">
            <div className="pointer-events-auto flex max-w-sm flex-col items-center gap-3 rounded-xl border-2 border-foreground bg-card p-5 text-center shadow-hard-lg">
              {error ? (
                <>
                  <p className="font-mono text-[12px] text-destructive uppercase">Couldn't load incidents</p>
                  <Button variant="outline" size="sm" onClick={() => setAttempt((n) => n + 1)}>
                    Retry
                  </Button>
                </>
              ) : (
                <>
                  <p className="text-eyebrow">No incidents match these filters</p>
                  {active && (
                    <Button variant="outline" size="sm" onClick={clearFilters}>
                      Clear filters
                    </Button>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </div>

      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent side="bottom" className="max-h-[85svh] overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Filter incidents</SheetTitle>
          </SheetHeader>
          <div className="px-4 pb-6">{filterPanel}</div>
        </SheetContent>
      </Sheet>
    </div>
  )
}
