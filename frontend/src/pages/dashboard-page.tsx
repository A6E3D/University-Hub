// Owner: Mir Shabab Hasnat (P0 shared page). The signed-in home is the campus
// map (Claude Design "University Hub", screen 01 Map dashboard): a side panel
// that lists what's on, shows the selected pin's details or the quick incident
// report, and a full-bleed map with filter chips, a legend and quick actions.
import type { Map as LeafletMap } from 'leaflet'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useMap, useMapEvents } from 'react-leaflet'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { CampusMap } from '@/components/map/campus-map'
import { Input } from '@/components/ui/input'
import { ActivityList } from '@/features/dashboard/activity-list'
import { BuildingLabels } from '@/features/dashboard/building-labels'
import { DashboardPins } from '@/features/dashboard/dashboard-pins'
import { EventPanel } from '@/features/dashboard/event-panel'
import { FOLLOW_ZOOM, FollowUser, MyLocationMarker, RecenterButton } from '@/features/dashboard/my-location'
import { matchesFilter, matchesSearch, type DashboardFilter } from '@/features/dashboard/items'
import { FilterChips, MapLegend } from '@/features/dashboard/map-overlays'
import { DraftPin, QuickReport } from '@/features/dashboard/quick-report'
import { useCurrentLocation } from '@/features/dashboard/use-current-location'
import { useDashboardData } from '@/features/dashboard/use-dashboard-data'
import { HeatLayer } from '@/features/incidents/components/heat-layer'
import { IncidentCard } from '@/features/incidents/components/incident-card'
import { CAMPUS_CENTER, isOnCampus } from '@/lib/campus'
import { useProfile } from '@/providers/profile-provider'

/** Hands the Leaflet map instance up, so "Incident here" can start at its centre. */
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

const quickButton =
  'flex items-center gap-3 rounded-md border-2 border-ink px-5 py-3.5 font-display text-[22px] whitespace-nowrap text-ink uppercase shadow-[5px_5px_0_var(--ink)] active:translate-x-[3px] active:translate-y-[3px] active:shadow-[2px_2px_0_var(--ink)]'

export function DashboardPage() {
  const navigate = useNavigate()
  const { isAdmin, isClubAdmin } = useProfile()
  const { items, buildings, loading, error, reload } = useDashboardData()
  const location = useCurrentLocation()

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
  // Follow the user by default - unless we were sent here to look at a
  // specific incident, which the map pans to instead.
  const [following, setFollowing] = useState(() => !params.has('incident'))
  const [recenterKey, setRecenterKey] = useState(0)
  const recenter = () => {
    setFollowing(true)
    setRecenterKey((n) => n + 1)
  }
  const [selectedKey, setSelectedKey] = useState<string | null>(() => {
    const id = params.get('incident')
    return id ? `i${id}` : null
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
  const [draft, setDraft] = useState<[number, number] | null>(null)
  const mapRef = useRef<LeafletMap | null>(null)
  const keepMap = useCallback((map: LeafletMap) => {
    mapRef.current = map
  }, [])

  const visible = useMemo(
    () => items.filter((item) => matchesFilter(item, filter) && matchesSearch(item, query)),
    [items, filter, query],
  )
  const selected = items.find((item) => item.key === selectedKey) ?? null

  const heatPoints = useMemo(
    () =>
      items.flatMap((item): [number, number, number][] =>
        item.kind === 'incident' ? [[item.latLng[0], item.latLng[1], item.incident.weight]] : [],
      ),
    [items],
  )

  const select = (key: string) => {
    setDraft(null)
    setSelectedKey(key)
    // The map pans to the pin, so stop following until Re-center.
    setFollowing(false)
  }

  /** "Incident here" means where you're standing: your location when it's on
   * campus, otherwise the middle of the map (drag the pin from there). */
  const startQuickReport = () => {
    setSelectedKey(null)
    const here = location.position
    if (here && isOnCampus(here)) {
      setDraft(here)
      mapRef.current?.flyTo(here, Math.max(mapRef.current.getZoom(), FOLLOW_ZOOM))
      return
    }
    const c = mapRef.current?.getCenter()
    setDraft(c ? [c.lat, c.lng] : [CAMPUS_CENTER[0], CAMPUS_CENTER[1]])
    if (here) toast("You're not on campus - drag the pin to where it happened.")
    else if (location.status === 'denied') toast('Location is blocked - drag the pin to where it happened.')
  }

  let panel: React.ReactNode
  if (draft) {
    panel = (
      <QuickReport position={draft} buildings={buildings} onCancel={() => setDraft(null)} onSubmitted={() => setDraft(null)} />
    )
  } else if (selected?.kind === 'event') {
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
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search events, clubs, buildings, issues…"
            aria-label="Search the map"
          />
        </div>
        <ActivityList
          all={items}
          visible={visible}
          loading={loading}
          error={error}
          query={query}
          selectedKey={selectedKey}
          onSelect={select}
          onHover={setHoverKey}
          onRetry={reload}
        />
      </>
    )
  }

  return (
    // Exactly the viewport under AppShell's 4rem header, so only the side
    // panel scrolls. `md:flex-none` matters: as a flex-1 item this would grow
    // to fit a long activity list, stretching the map and pushing its
    // bottom buttons off screen. On narrow screens the map stacks on top and
    // the panel scrolls underneath.
    <div className="flex flex-1 flex-col md:h-[calc(100svh-4rem)] md:flex-none md:flex-row">
      <aside className="order-2 flex min-h-0 w-full shrink-0 flex-col overflow-y-auto border-t-2 border-foreground bg-card md:order-none md:w-[390px] md:border-t-0 md:border-r-2">
        {panel}
      </aside>

      <div className="relative order-1 h-[60svh] min-w-0 flex-1 md:h-auto">
        <CampusMap className="absolute inset-0 h-full min-h-0">
          <MapHandle onReady={keepMap} />
          {/* Not during a quick report, so a stray tap can't throw it away. */}
          {!draft && <MapBackgroundClick onClick={() => setSelectedKey(null)} />}
          {heat && <HeatLayer points={heatPoints} />}
          <BuildingLabels buildings={buildings} />
          <DashboardPins
            items={draft ? [] : visible}
            selectedKey={selectedKey}
            hoverKey={hoverKey}
            onSelect={select}
          />
          <MyLocationMarker location={location} />
          <FollowUser
            location={location}
            following={following}
            recenterKey={recenterKey}
            onUserMove={() => setFollowing(false)}
          />
          {draft && <DraftPin position={draft} onMove={setDraft} />}
        </CampusMap>

        {!draft && <FilterChips value={filter} onChange={setFilter} heat={heat} onHeatChange={setHeat} />}
        <MapLegend />
        <RecenterButton location={location} following={following} onRecenter={recenter} />

        {!draft && (
          <div className="absolute bottom-6 left-1/2 z-[1000] flex -translate-x-1/2 gap-3">
            <button type="button" onClick={startQuickReport} className={`${quickButton} bg-brand-orange`}>
              <span className="grid size-[26px] place-items-center rounded-[4px] bg-ink text-[17px] text-brand-orange">!</span>
              Incident here
            </button>
            {(isAdmin || isClubAdmin) && (
              <button type="button" onClick={() => navigate('/events/new')} className={`${quickButton} bg-brand-pink`}>
                <span className="grid size-[26px] place-items-center rounded-full bg-ink text-[19px] text-brand-pink">+</span>
                New event
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
