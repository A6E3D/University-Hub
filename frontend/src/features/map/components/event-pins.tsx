// Owner: Borhan Uddin (B6, B7). One marker per event from GET /map/events.
import { useEffect, useMemo } from 'react'
import { Marker, useMap } from 'react-leaflet'
import { eventPinIcon, type PinLook } from '@/features/map/components/event-pin-icon'
import type { MapEventPin } from '@/features/map/types'

type EventPinsProps = {
  pins: MapEventPin[]
  selectedId: number | null
  hoverId: number | null
  /** The deep-linked event: when it's selected, fly and zoom in to it
   * instead of just panning. */
  flyToId?: number | null
  onSelect: (id: number) => void
}

const SIZE = { normal: 26, hover: 32, selected: 36 }
const FLY_ZOOM = 17

/** Pixel offsets that fan out events sharing the same spot (events placed
 * at a building all get that building's exact coordinates). */
function spreadOffsets(pins: MapEventPin[]): Map<number, [number, number]> {
  const groups = new Map<string, number[]>()
  for (const pin of pins) {
    // 5 decimals is ~1 m: anything closer than that is "the same spot".
    const key = `${pin.latitude.toFixed(5)},${pin.longitude.toFixed(5)}`
    groups.set(key, [...(groups.get(key) ?? []), pin.id])
  }

  const offsets = new Map<number, [number, number]>()
  for (const ids of groups.values()) {
    if (ids.length < 2) continue
    // Grow the ring with the group so neighbouring 26px circles don't touch.
    const radius = Math.max(16, (ids.length * 30) / (2 * Math.PI))
    ids.forEach((id, i) => {
      const angle = -Math.PI / 2 + (2 * Math.PI * i) / ids.length
      offsets.set(id, [Math.round(radius * Math.cos(angle)), Math.round(radius * Math.sin(angle))])
    })
  }
  return offsets
}

export function EventPins({ pins, selectedId, hoverId, flyToId = null, onSelect }: EventPinsProps) {
  const map = useMap()
  const offsets = useMemo(() => spreadOffsets(pins), [pins])

  // Bring the selected pin into view, also when it was picked from the list.
  // One effect for both moves, so a pan and a fly never fight each other.
  const selected = pins.find((pin) => pin.id === selectedId)
  const selectedLat = selected?.latitude
  const selectedLng = selected?.longitude
  const fly = selectedId !== null && selectedId === flyToId
  useEffect(() => {
    if (selectedLat === undefined || selectedLng === undefined) return
    if (fly) {
      map.flyTo([selectedLat, selectedLng], Math.max(map.getZoom(), FLY_ZOOM), { duration: 0.8 })
    } else {
      map.panTo([selectedLat, selectedLng], { animate: true })
    }
  }, [map, selectedLat, selectedLng, fly])

  return pins.map((pin) => {
    const isSelected = pin.id === selectedId
    const isHover = pin.id === hoverId
    const look: PinLook = isSelected ? 'selected' : pin.is_happening_now ? 'live' : 'upcoming'
    const size = isSelected ? SIZE.selected : isHover ? SIZE.hover : SIZE.normal
    return (
      <Marker
        key={pin.id}
        position={[pin.latitude, pin.longitude]}
        icon={eventPinIcon(look, size, offsets.get(pin.id))}
        title={pin.title}
        alt={pin.title}
        zIndexOffset={isSelected ? 900 : isHover ? 800 : 0}
        eventHandlers={{ click: () => onSelect(pin.id) }}
      />
    )
  })
}
