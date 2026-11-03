// Owner: Muhammad Abeed Hassan (A4). Rendered by Borhan's map page inside
// <CampusMap> - the props are frozen (docs/team-plan.md §5.5).
import { useCallback, useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import { Marker, useMap, useMapEvents } from 'react-leaflet'
import { MapPinIcon } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { errorMessage } from '@/features/clubs/api'
import {
  type PlaceableEvent,
  listBuildings,
  listPlaceableEvents,
  saveEventLocation,
} from '@/features/map/pin-placement/api'
import { placementIcon } from '@/features/map/pin-placement/pin-marker'
import { CAMPUS_BOUNDS } from '@/lib/campus'
import { useProfile } from '@/providers/profile-provider'
import type { Building } from '@/types/building'

export type PinPlacementControlProps = {
  /** Set by the pin side panel's "Move pin" button; null when idle. */
  moveEventId: number | null
  /** Call when placement ends; `saved` tells the map page to refresh pins. */
  onDone: (saved: boolean) => void
}

type Phase = 'idle' | 'picking' | 'placing'

const campusBounds = L.latLngBounds(CAMPUS_BOUNDS as L.LatLngTuple[])
const NO_BUILDING = 'none'

const formatWhen = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })

export function PinPlacementControl({ moveEventId, onDone }: PinPlacementControlProps) {
  const map = useMap()
  const { isAdmin, isClubAdmin } = useProfile()
  const canPlace = isAdmin || isClubAdmin

  const panelRef = useRef<HTMLDivElement | null>(null)
  const onDoneRef = useRef(onDone)
  const fromMoveRef = useRef(false)

  const [phase, setPhase] = useState<Phase>('idle')
  const [events, setEvents] = useState<PlaceableEvent[] | null>(null)
  const [listError, setListError] = useState<string | null>(null)
  const [target, setTarget] = useState<PlaceableEvent | null>(null)
  const [position, setPosition] = useState<L.LatLng | null>(null)
  const [buildingId, setBuildingId] = useState<number | null>(null)
  const [buildings, setBuildings] = useState<Building[]>([])
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    onDoneRef.current = onDone
  })

  // The panel sits on top of the map: stop its clicks/drags/scrolls from reaching Leaflet.
  const attachPanel = useCallback((node: HTMLDivElement | null) => {
    panelRef.current = node
    if (node) {
      L.DomEvent.disableClickPropagation(node)
      L.DomEvent.disableScrollPropagation(node)
    }
  }, [])

  const reset = useCallback(() => {
    setPhase('idle')
    setTarget(null)
    setPosition(null)
    setBuildingId(null)
    setSaving(false)
    fromMoveRef.current = false
  }, [])

  const beginPlacing = useCallback(
    (event: PlaceableEvent) => {
      const start =
        event.latitude !== null && event.longitude !== null ? L.latLng(event.latitude, event.longitude) : null
      setTarget(event)
      setPosition(start)
      setBuildingId(event.building_id)
      setPhase('placing')
      if (start) map.flyTo(start, Math.max(map.getZoom(), 17), { duration: 0.5 })
      void listBuildings()
        .then(setBuildings)
        .catch(() => setBuildings([])) // the building snap is optional
    },
    [map],
  )

  const loadEvents = useCallback(async (): Promise<PlaceableEvent[] | null> => {
    try {
      const rows = await listPlaceableEvents()
      setEvents(rows)
      setListError(null)
      return rows
    } catch (e) {
      setListError(errorMessage(e, 'Could not load your events.'))
      return null
    }
  }, [])

  // "Move pin" from Borhan's panel: jump straight into placing that event.
  useEffect(() => {
    if (moveEventId === null) {
      if (fromMoveRef.current) reset()
      return
    }
    let cancelled = false
    fromMoveRef.current = true
    listPlaceableEvents()
      .then((rows) => {
        if (cancelled) return
        setEvents(rows)
        const event = rows.find((e) => e.id === moveEventId)
        if (event) {
          beginPlacing(event)
        } else {
          toast.error('You can’t move this event’s pin.')
          fromMoveRef.current = false
          onDoneRef.current(false)
        }
      })
      .catch((e) => {
        if (cancelled) return
        toast.error(errorMessage(e, 'Could not load your events.'))
        fromMoveRef.current = false
        onDoneRef.current(false)
      })
    return () => {
      cancelled = true
    }
  }, [moveEventId, beginPlacing, reset])

  // Crosshair cursor while placing.
  useEffect(() => {
    if (phase !== 'placing') return
    const container = map.getContainer()
    container.style.cursor = 'crosshair'
    return () => {
      container.style.cursor = ''
    }
  }, [phase, map])

  const moveTo = useCallback((latlng: L.LatLng) => {
    if (!campusBounds.contains(latlng)) {
      toast.error('That location is outside campus')
      return false
    }
    setPosition(latlng)
    setBuildingId(null) // a hand-placed pin no longer belongs to a building
    return true
  }, [])

  useMapEvents({
    click(e) {
      if (phase === 'placing' && !saving) moveTo(e.latlng)
    },
  })

  const openPicker = () => {
    setPhase('picking')
    setListError(null)
    setEvents(null)
    void loadEvents()
  }

  const finish = (saved: boolean) => {
    reset()
    onDoneRef.current(saved)
  }

  const save = async () => {
    if (!target || !position) return
    setSaving(true)
    try {
      await saveEventLocation(target.id, {
        latitude: position.lat,
        longitude: position.lng,
        building_id: buildingId,
      })
      toast.success(`Pin saved for ${target.title}`)
      finish(true)
    } catch (e) {
      toast.error(errorMessage(e, 'Could not save the pin. Try again.'))
      setSaving(false)
    }
  }

  const snapToBuilding = (value: string | null) => {
    if (!value || value === NO_BUILDING) {
      setBuildingId(null)
      return
    }
    const building = buildings.find((b) => String(b.id) === value)
    if (!building) return
    const latlng = L.latLng(building.latitude, building.longitude)
    setPosition(latlng)
    setBuildingId(building.id)
    map.panTo(latlng)
  }

  if (!canPlace) return null

  const buildingItems: Record<string, string> = { [NO_BUILDING]: 'No building' }
  for (const b of buildings) buildingItems[String(b.id)] = b.code ? `${b.name} (${b.code})` : b.name

  return (
    <>
      <div
        ref={attachPanel}
        className="absolute top-3 left-3 z-[1000] flex w-[min(22rem,calc(100%-1.5rem))] flex-col gap-3 text-foreground"
      >
        {phase === 'idle' && (
          <Button onClick={openPicker} className="w-fit shadow-hard">
            <MapPinIcon /> Place a pin
          </Button>
        )}

        {phase === 'picking' && (
          <div className="overflow-hidden rounded-xl border-2 border-foreground bg-card shadow-hard-lg">
            <div className="border-b-2 border-foreground bg-brand-pink px-4 py-2 text-eyebrow text-ink">
              Which event?
            </div>
            <div className="flex max-h-72 flex-col gap-2 overflow-y-auto p-3">
              {listError ? (
                <>
                  <p role="alert" className="text-eyebrow text-destructive">
                    {listError}
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setListError(null)
                      setEvents(null)
                      void loadEvents()
                    }}
                  >
                    Try again
                  </Button>
                </>
              ) : events === null ? (
                <div aria-busy="true" className="flex flex-col gap-2">
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                </div>
              ) : events.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  You have no upcoming events to pin. Create an event for your club first.
                </p>
              ) : (
                events.map((event) => (
                  <button
                    key={event.id}
                    type="button"
                    onClick={() => beginPlacing(event)}
                    className="rounded-sm border-2 border-foreground bg-background p-2 text-left hover:bg-brand-yellow hover:text-ink focus-visible:ring-3 focus-visible:ring-ring"
                  >
                    <div className="font-medium">{event.title}</div>
                    <div className="text-xs text-muted-foreground">
                      {event.club.name} · {formatWhen(event.start_time)}
                      {event.latitude === null ? ' · no pin yet' : ''}
                    </div>
                  </button>
                ))
              )}
            </div>
            <div className="border-t-2 border-foreground p-2">
              <Button variant="ghost" size="sm" onClick={() => setPhase('idle')}>
                Cancel
              </Button>
            </div>
          </div>
        )}

        {phase === 'placing' && target && (
          <div className="overflow-hidden rounded-xl border-2 border-foreground bg-card shadow-hard-lg">
            <div className="border-b-2 border-foreground bg-brand-pink px-4 py-2 text-eyebrow text-ink">
              Click on the map to place {target.title}
            </div>
            <div className="flex flex-col gap-3 p-3 text-sm">
              <p className="text-muted-foreground">
                {position ? 'Drag the pin to adjust it, or click elsewhere to move it.' : 'No pin yet — click where the event happens.'}
              </p>
              <div className="flex flex-col gap-1">
                <span className="text-eyebrow">Snap to a building (optional)</span>
                <Select
                  value={buildingId === null ? NO_BUILDING : String(buildingId)}
                  onValueChange={snapToBuilding}
                  items={buildingItems}
                  disabled={saving}
                >
                  <SelectTrigger size="sm" className="w-full" aria-label="Snap to a building">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="z-[1100]">
                    {Object.entries(buildingItems).map(([value, label]) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex gap-2">
                <Button size="sm" onClick={() => void save()} disabled={!position || saving}>
                  {saving ? 'Saving...' : 'Save pin'}
                </Button>
                <Button size="sm" variant="outline" onClick={() => finish(false)} disabled={saving}>
                  Cancel
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>

      {phase === 'placing' && position && (
        <Marker
          position={position}
          icon={placementIcon}
          draggable
          eventHandlers={{
            dragend(e) {
              const latlng = (e.target as L.Marker).getLatLng()
              if (!moveTo(latlng)) setPosition((p) => (p ? L.latLng(p.lat, p.lng) : p)) // snap back
            },
          }}
        />
      )}
    </>
  )
}
