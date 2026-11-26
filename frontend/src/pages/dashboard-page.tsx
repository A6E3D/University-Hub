// Owner: Mir Shabab Hasnat (P0 shared page). The signed-in home is the campus
// map (Claude Design "University Hub", screen 01 Map dashboard): a side panel
// that lists what's on or shows the selected pin's details, and a full-bleed
// map with filter chips, a legend, building labels, "Incident now" and
// "Activity now".
import type { Map as LeafletMap } from 'leaflet'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useMap, useMapEvents } from 'react-leaflet'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { CampusMap } from '@/components/map/campus-map'
import { Input } from '@/components/ui/input'
import { ActivityList } from '@/features/dashboard/activity-list'
import { ActivityNowButton } from '@/features/dashboard/activity-now'
import { BuildingLabels, type SignalCounts } from '@/features/dashboard/building-labels'
import { DashboardPins } from '@/features/dashboard/dashboard-pins'
import { EventPanel } from '@/features/dashboard/event-panel'
import { FollowUser, MyLocationMarker, RecenterButton } from '@/features/dashboard/my-location'
import { matchesBuildingSearch, matchesFilter, matchesSearch, type DashboardFilter } from '@/features/dashboard/items'
import { FilterChips, MapLegend } from '@/features/dashboard/map-overlays'
import { IncidentNowButton } from '@/features/dashboard/incident-now'
import { useSignals } from '@/features/dashboard/signals'
import { useCurrentLocation } from '@/features/dashboard/use-current-location'
import { useDashboardData } from '@/features/dashboard/use-dashboard-data'
import { HeatLayer, type HeatGradient } from '@/features/incidents/components/heat-layer'
import { IncidentCard } from '@/features/incidents/components/incident-card'
import { useProfile } from '@/providers/profile-provider'

/** Hands the Leaflet map instance up to the page. */
function MapHandle({ onReady }: { onReady: (map: LeafletMap) => void }) {
  const map = useMap()
  useEffect(() => onReady(map), [map, onReady])
  return null
}

/** Tapping empty map clears the selection (pin clicks don't bubble up here). */
function MapBackgroundClick({ onClick }: { onClick: () => void }) {
  useMapEvents({ click: onClick })
  return null
}

/** "Activity now" signals get their own all-lavender heat layer, so busy spots
 * never read as dangerous ones on the incident gradient. */
const ACTIVITY_GRADIENT: HeatGradient = { 0.2: '--brand-lavender', 1: '--brand-lavender' }

const quickButton =
  'flex items-center gap-3 rounded-md border-2 border-ink px-5 py-3.5 font-display text-[22px] whitespace-nowrap text-ink uppercase shadow-[5px_5px_0_var(--ink)] active:translate-x-[3px] active:translate-y-[3px] active:shadow-[2px_2px_0_var(--ink)]'

export function DashboardPage() {
  const navigate = useNavigate()
  const { isAdmin, isClubAdmin } = useProfile()
  const { items, buildings, loading, error, reload } = useDashboardData()
  const location = useCurrentLocation()
  const { signals, reload: reloadSignals } = useSignals()

  // ?heat=1 turns the heat map on; ?incident=ID opens that incident (links
  // from the incidents table).
  const [params, setParams] = useSearchParams()
  const heat = params.get('heat') === '1'
  const setHeat = (on: boolean) =>
    setParams(
      (p) => {
        if (on) p.set('heat', '1')
        else p.delete('heat')
        return p
      },
      { replace: true },
    )

  const [filter, setFilter] = useState<DashboardFilter>('all')
  const [query, setQuery] = useState('')
  const [selectedBuildingId, setSelectedBuildingId] = useState<number | null>(null)
  // Follow the user by default - unless we were sent here to look at a
  // specific incident, which the map pans to instead.
  const [following, setFollowing] = useState(() => !params.has('incident') && !params.has('event'))
  const [recenterKey, setRecenterKey] = useState(0)
  const recenter = () => {
    setFollowing(true)
    setRecenterKey((n) => n + 1)
  }
  const [selectedKey, setSelectedKey] = useState<string | null>(() => {
    const id = params.get('incident')
    if (id && /^\d+$/.test(id)) return `i${id}`
    const eventId = params.get('event')
    return eventId && /^\d+$/.test(eventId) ? `e${eventId}` : null
  })
  // ?incident= is read once above; drop it so a reload doesn't reopen it.
  useEffect(() => {
    if (!params.has('incident')) return
    setParams(
      (p) => {
        p.delete('incident')
        return p
      },
      { replace: true },
    )
  }, [params, setParams])
  const [hoverKey, setHoverKey] = useState<string | null>(null)
  const mapRef = useRef<LeafletMap | null>(null)
  const keepMap = useCallback((map: LeafletMap) => {
    mapRef.current = map
  }, [])

  const visible = useMemo(
    () => items.filter((item) => matchesFilter(item, filter) && matchesSearch(item, query)),
    [items, filter, query],
  )
  const matchingBuildings = useMemo(
    () => buildings.filter((building) => matchesBuildingSearch(building, query)),
    [buildings, query],
  )

  const selected = items.find((item) => item.key === selectedKey) ?? null

  // Reports weigh by severity; each "Incident now" signal counts like a
  // medium report (signals are never pins - they only show here and in the
  // building label counts).
  const heatPoints = useMemo(
    (): [number, number, number][] => [
      ...items.flatMap((item): [number, number, number][] =>
        item.kind === 'incident' ? [[item.latLng[0], item.latLng[1], item.incident.weight]] : [],
      ),
      ...signals.filter((sig) => sig.kind === 'incident').map((sig): [number, number, number] => [sig.latitude, sig.longitude, 0.7]),
    ],
    [items, signals],
  )
  const activityPoints = useMemo(
    () => signals.filter((sig) => sig.kind === 'activity').map((sig): [number, number, number] => [sig.latitude, sig.longitude, 0.7]),
    [signals],
  )
  const signalCounts = useMemo(() => {
    const counts = new Map<number, SignalCounts>()
    for (const sig of signals) {
      if (sig.building_id === null) continue
      const c = counts.get(sig.building_id) ?? { activity: 0, incident: 0 }
      c[sig.kind] += 1
      counts.set(sig.building_id, c)
    }
    return counts
  }, [signals])

  const select = (key: string) => {
    setSelectedBuildingId(null)
    setSelectedKey(key)
    // The map pans to the pin, so stop following until Re-center.
    setFollowing(false)
  }

  const selectBuilding = (buildingId: number) => {
    setSelectedKey(null)
    setSelectedBuildingId(buildingId)
    setFollowing(false)
  }
  let panel: React.ReactNode
  if (selected?.kind === 'event') {
    panel = <EventPanel key={selected.key} event={selected.event} onBack={() => setSelectedKey(null)} />
  } else if (selected?.kind === 'incident') {
    panel = (
      <div className="p-[18px]">
        <IncidentCard
          key={selected.key}
          incidentId={selected.incident.id}
          onBack={() => setSelectedKey(null)}
          onSeverityChange={reload}
          onStatusChange={reload}
        />
      </div>
    )
  } else {
    panel = (
      <>
        <div className="border-b-2 border-foreground p-3">
          <Input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setSelectedBuildingId(null)
            }}
            onKeyDown={(e) => {
              if (e.key !== 'Enter' || matchingBuildings.length === 0) return
              e.preventDefault()
              selectBuilding(matchingBuildings[0].id)
            }}
            placeholder="Search events, clubs, buildings, issues…"
            aria-label="Search the map"
          />
        </div>
        <ActivityList
          all={items}
          visible={visible}
          buildings={matchingBuildings}
          loading={loading}
          error={error}
          query={query}
          selectedKey={selectedKey}
          selectedBuildingId={selectedBuildingId}
          onSelect={select}
          onSelectBuilding={selectBuilding}
          onHover={setHoverKey}
          onRetry={reload}
        />
      </>
    )
  }

  return (
    // Exactly the viewport under AppShell's 5rem (80px) header, so only the side
    // panel scrolls. `md:flex-none` matters: as a flex-1 item this would grow
    // to fit a long activity list, stretching the map and pushing its
    // bottom buttons off screen. On narrow screens the map stacks on top and
    // the panel scrolls underneath.
    <div className="flex flex-1 flex-col md:h-[calc(100svh-5rem)] md:flex-none md:flex-row">
      <aside className="order-2 flex min-h-0 w-full shrink-0 flex-col overflow-y-auto border-t-2 border-foreground bg-card md:order-none md:w-[390px] md:border-t-0 md:border-r-2">
        {panel}
      </aside>

      <div className="relative order-1 h-[60svh] min-w-0 flex-1 md:h-auto">
        <CampusMap className="absolute inset-0 h-full min-h-0">
          <MapHandle onReady={keepMap} />
          <MapBackgroundClick
            onClick={() => {
              setSelectedKey(null)
              setSelectedBuildingId(null)
            }}
          />
          {/* Activity first, so incident heat draws on top of it. */}
          {heat && <HeatLayer points={activityPoints} gradient={ACTIVITY_GRADIENT} />}
          {heat && <HeatLayer points={heatPoints} />}
          <BuildingLabels buildings={buildings} counts={signalCounts} onSelectBuilding={selectBuilding} />
          <DashboardPins
            items={visible}
            buildings={buildings}
            selectedKey={selectedKey}
            highlightedKeys={query.trim() ? visible.map((item) => item.key) : []}
            selectedBuildingId={selectedBuildingId}
            hoverKey={hoverKey}
            onSelect={select}
            onSelectBuilding={selectBuilding}
          />
          <MyLocationMarker location={location} />
          <FollowUser
            location={location}
            following={following}
            recenterKey={recenterKey}
            onUserMove={() => setFollowing(false)}
          />
        </CampusMap>

        <FilterChips value={filter} onChange={setFilter} heat={heat} onHeatChange={setHeat} />
        <MapLegend />
        <RecenterButton location={location} following={following} onRecenter={recenter} />

        <div className="absolute bottom-6 left-1/2 z-[1000] flex w-max max-w-[calc(100%-2rem)] -translate-x-1/2 flex-wrap justify-center gap-3">
          <IncidentNowButton
            location={location}
            buildings={buildings}
            className={quickButton}
            onSent={() => {
              setHeat(true)
              reloadSignals()
            }}
          />
          <ActivityNowButton
            location={location}
            buildings={buildings}
            className={quickButton}
            onSent={() => {
              setHeat(true)
              reloadSignals()
            }}
          />
          {(isAdmin || isClubAdmin) && (
            <button type="button" onClick={() => navigate('/events/new')} className={`${quickButton} bg-brand-pink`}>
              <span className="grid size-[26px] place-items-center rounded-full bg-ink text-[19px] text-brand-pink">+</span>
              New event
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
