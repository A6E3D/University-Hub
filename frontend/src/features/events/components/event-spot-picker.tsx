// Owner: Mir Shabab Hasnat. Map for the student "something's happening here"
// form (/events/new): shows where the event's pin will go and lets the student
// click or drag it to the exact spot. The parent decides where the pin starts
// (their current location, or the building they picked).
import L from 'leaflet'
import { useEffect } from 'react'
import { Marker, useMap, useMapEvents } from 'react-leaflet'
import { CampusMap } from '@/components/map/campus-map'
import { placementIcon } from '@/features/map/pin-placement/pin-marker'
import { cn } from '@/lib/utils'

export type Spot = [number, number]

function ClickToPlace({ onPlace }: { onPlace: (spot: Spot) => void }) {
  useMapEvents({ click: (e) => onPlace([e.latlng.lat, e.latlng.lng]) })
  return null
}

/** Pans to the pin when it moves for a reason other than the user dragging it
 * (location found, building picked), so it never ends up off screen. */
function FollowSpot({ spot, follow }: { spot: Spot; follow: boolean }) {
  const map = useMap()
  // Depend on the numbers, not the array: the parent builds a new one each render.
  const [lat, lng] = spot
  useEffect(() => {
    if (follow) map.flyTo([lat, lng], Math.max(map.getZoom(), 17), { duration: 0.6 })
  }, [follow, map, lat, lng])
  return null
}

export function EventSpotPicker({
  spot,
  onPick,
  follow,
  status,
  action,
  invalid,
}: {
  spot: Spot
  /** The user clicked the map or dragged the pin. */
  onPick: (spot: Spot) => void
  /** Fly to `spot` when it changes (false while the user is placing it by hand). */
  follow: boolean
  /** One line above the map saying where the pin came from. */
  status: string
  /** Optional button on the right of the status bar (e.g. "Use my location"). */
  action?: React.ReactNode
  invalid?: boolean
}) {
  return (
    <div
      className={cn(
        'overflow-hidden rounded-lg border-2 border-foreground bg-background',
        invalid && 'border-destructive ring-3 ring-destructive/20',
      )}
    >
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-3 border-b-2 border-foreground px-3 py-2">
        <span className="text-eyebrow text-muted-foreground">{status}</span>
        {action}
      </div>
      <CampusMap className="h-80 min-h-80">
        <ClickToPlace onPlace={onPick} />
        <FollowSpot spot={spot} follow={follow} />
        <Marker
          position={spot}
          icon={placementIcon}
          draggable
          eventHandlers={{
            dragend: (e) => {
              const { lat, lng } = (e.target as L.Marker).getLatLng()
              onPick([lat, lng])
            },
          }}
        />
      </CampusMap>
    </div>
  )
}
