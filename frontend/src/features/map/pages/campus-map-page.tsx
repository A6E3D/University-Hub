// Owner: Borhan Uddin (B6, B7). US-4.1A campus map + US-4.2A interactable
// event pins, laid out like design screen 01 (docs/team-plan.md §6.3).
import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { CampusMap } from '@/components/map/campus-map'
import { apiErrorMessage } from '@/features/events/format'
import { listMapEvents } from '@/features/map/api'
import { EventList } from '@/features/map/components/event-list'
import { EventPanel } from '@/features/map/components/event-panel'
import { EventPins } from '@/features/map/components/event-pins'
import { PinPlacementControl } from '@/features/map/components/pin-placement-control'
import type { MapEventPin } from '@/features/map/types'
import { type When, parseWhen, whenRange } from '@/features/map/when'

type Loaded = { key: string; pins: MapEventPin[] | null; error: string | null }

export function CampusMapPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const when = parseWhen(searchParams.get('when'))
  const { pins, error, refreshing, refetch } = useMapEvents(when)

  const setWhen = (next: When) =>
    setSearchParams(
      (prev) => {
        // Copy so other params (e.g. ?event=) survive.
        const params = new URLSearchParams(prev)
        if (next === 'all') params.delete('when')
        else params.set('when', next)
        return params
      },
      // Switching filters shouldn't fill the Back button's history.
      { replace: true },
    )
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [hoverId, setHoverId] = useState<number | null>(null)
  const [moveEventId, setMoveEventId] = useState<number | null>(null)

  // ?event=<id> deep link (the event page's "View on map"). Handled once per
  // id, after the pins for the current filter have loaded: afterwards the
  // user can deselect or pick other pins, and a refetch (focus, Refresh,
  // saved pin) won't snap the selection back to the linked event.
  const linkedId = parseId(searchParams.get('event'))
  const [handledLinkId, setHandledLinkId] = useState<number | null>(null)
  const [missingLinkId, setMissingLinkId] = useState<number | null>(null)
  if (linkedId !== null && linkedId !== handledLinkId && pins !== null && !refreshing) {
    // Adjusting state during render (React's documented alternative to a
    // setState-in-effect): it re-renders straight away with the selection.
    setHandledLinkId(linkedId)
    if (pins.some((pin) => pin.id === linkedId)) setSelectedId(linkedId)
    else setMissingLinkId(linkedId)
  }
  useEffect(() => {
    // The toast id stops a duplicate if the same miss is reported twice.
    if (missingLinkId !== null) {
      toast.error('This event has no map location yet', { id: `map-missing-${missingLinkId}` })
    }
  }, [missingLinkId])

  // Derived, so a pin that disappears on refetch (cancelled, moved off the
  // list) just drops the sidebar back to the list.
  const selected = pins?.find((pin) => pin.id === selectedId) ?? null

  // Abeed's control calls this when placement ends, from "Move pin" or from
  // its own "Place a pin" button. A saved pin only shows up after a refetch.
  const onPlacementDone = useCallback(
    (saved: boolean) => {
      setMoveEventId(null)
      if (saved) refetch()
    },
    [refetch],
  )

  // While a pin is being moved, Abeed's control draws its own draggable
  // marker for it; hide ours so there aren't two pins for one event.
  const visiblePins = pins?.filter((pin) => pin.id !== moveEventId) ?? []

  return (
    <div className="flex flex-col min-[860px]:h-[calc(100svh-4rem)] min-[860px]:flex-row">
      <aside className="order-2 w-full border-t-2 border-foreground bg-card min-[860px]:order-1 min-[860px]:w-[390px] min-[860px]:shrink-0 min-[860px]:overflow-y-auto min-[860px]:border-t-0 min-[860px]:border-r-2">
        {selected ? (
          <EventPanel
            key={selected.id}
            pin={selected}
            onBack={() => setSelectedId(null)}
            onMove={() => setMoveEventId(selected.id)}
            moving={moveEventId !== null}
          />
        ) : (
          <EventList
            pins={pins}
            error={error}
            when={when}
            onWhenChange={setWhen}
            refreshing={refreshing}
            onRefresh={refetch}
            onSelect={setSelectedId}
            onHover={setHoverId}
          />
        )}
      </aside>

      <div className="relative order-1 h-[60svh] min-w-0 flex-1 min-[860px]:order-2 min-[860px]:h-auto">
        <CampusMap>
          <EventPins
            pins={visiblePins}
            selectedId={selectedId}
            hoverId={hoverId}
            flyToId={handledLinkId}
            onSelect={setSelectedId}
          />
          <PinPlacementControl moveEventId={moveEventId} onDone={onPlacementDone} />
        </CampusMap>

        {/* Overlays are siblings of the map (not Leaflet children), so their
            clicks never reach Leaflet. Hidden on phones, where Abeed's
            placement panel spans the full width of the map. */}
        <Legend />

        {pins !== null && pins.length === 0 && (
          <div className="pointer-events-none absolute inset-0 z-[1000] grid place-items-center p-4">
            <div className="rounded-xl border-2 border-foreground bg-card px-5 py-4 text-eyebrow shadow-hard-lg">
              No events available
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

/** GET /map/events for the date filter. A refetch or filter change keeps
 * showing the current pins until the new ones arrive (`refreshing` is true
 * meanwhile), so saving a pin doesn't blank the map. */
function useMapEvents(when: When) {
  const [version, setVersion] = useState(0)
  const [loaded, setLoaded] = useState<Loaded>({ key: '', pins: null, error: null })
  const hasPins = useRef(false)
  const key = `${when}#${version}`

  useEffect(() => {
    let active = true
    // Computed per request, so "Today" still means today after midnight.
    listMapEvents(whenRange(when))
      .then((pins) => {
        if (!active) return
        hasPins.current = true
        setLoaded({ key, pins, error: null })
      })
      .catch((e: unknown) => {
        if (!active) return
        const message = apiErrorMessage(e, "Couldn't load events.")
        // With pins already on screen, keep them and just say so.
        if (hasPins.current) toast.error(`Couldn't refresh the map. ${message}`)
        setLoaded((prev) => ({ key, pins: prev.pins, error: message }))
      })
    return () => {
      active = false
    }
  }, [key, when])

  const refetch = useCallback(() => setVersion((v) => v + 1), [])

  // Coming back to the tab (e.g. after editing an event elsewhere) shows
  // fresh pins without a manual refresh.
  useEffect(() => {
    window.addEventListener('focus', refetch)
    return () => window.removeEventListener('focus', refetch)
  }, [refetch])

  return { pins: loaded.pins, error: loaded.error, refreshing: loaded.key !== key, refetch }
}

/** A positive integer id from the URL, else null (ignores "?event=abc"). */
function parseId(value: string | null): number | null {
  return value !== null && /^\d+$/.test(value) && Number(value) > 0 ? Number(value) : null
}

function Legend() {
  return (
    <div className="absolute top-3 right-3 z-[1000] hidden flex-col gap-1.5 rounded-lg border-2 border-foreground bg-card px-3 py-2.5 shadow-hard sm:flex">
      <span className="text-eyebrow text-muted-foreground">Legend</span>
      <LegendRow className="bg-brand-mint" label="Live now" />
      <LegendRow className="bg-brand-pink" label="Upcoming" />
      <LegendRow className="bg-brand-yellow" label="Selected" />
    </div>
  )
}

function LegendRow({ className, label }: { className: string; label: string }) {
  return (
    <span className="flex items-center gap-2 font-mono text-xs uppercase">
      <span className={`size-3.5 rounded-full border-2 border-ink ${className}`} aria-hidden />
      {label}
    </span>
  )
}
