// Owner: Mir Shabab Hasnat. "You are here" on the dashboard map: a magenta
// dot - the one brand colour no pin uses, so it never reads as an event or
// incident - with a cream ring, a pulse and an accuracy circle, plus the
// locate-me button that flies the map to it.
import L from 'leaflet'
import { useEffect, useMemo, useRef } from 'react'
import { Locate, LocateFixed } from 'lucide-react'
import { Circle, Marker, useMap, useMapEvents } from 'react-leaflet'
import { isOnCampus } from '@/lib/campus'
import { cn } from '@/lib/utils'
import type { CurrentLocation } from './use-current-location'

const YOU_ICON = L.divIcon({
  className: 'uh-marker',
  html:
    '<div class="relative size-[24px]">' +
    '<span class="pointer-events-none absolute inset-0 rounded-full bg-brand-magenta animate-[uh-pulse_1.6s_ease-out_infinite]"></span>' +
    '<span class="absolute inset-0 rounded-full border-2 border-ink bg-cream shadow-[2px_2px_0_var(--ink)]"></span>' +
    '<span class="absolute inset-[5px] rounded-full bg-brand-magenta"></span>' +
    '</div>',
  iconSize: [24, 24],
  iconAnchor: [12, 12],
})

export function MyLocationMarker({ location }: { location: CurrentLocation }) {
  // Leaflet paths take real colours, so read the design tokens once.
  const pathOptions = useMemo(() => {
    const style = getComputedStyle(document.documentElement)
    const magenta = style.getPropertyValue('--brand-magenta').trim()
    return { color: magenta, weight: 1.5, fillColor: magenta, fillOpacity: 0.12, interactive: false }
  }, [])

  if (!location.position) return null
  return (
    <>
      {location.accuracy !== null && location.accuracy < 500 && (
        <Circle center={location.position} radius={location.accuracy} pathOptions={pathOptions} />
      )}
      {/* Above the pins (selected = 900) so a pin at the same spot can't hide
          it - it's non-interactive, so clicks still reach the pin underneath.
          Below the quick-report pin (1000). */}
      <Marker position={location.position} icon={YOU_ICON} interactive={false} zIndexOffset={950} />
    </>
  )
}

/** Street level - close enough to see which entrance you're at. */
export const FOLLOW_ZOOM = 17

type FollowUserProps = {
  location: CurrentLocation
  following: boolean
  /** Bumped by the locate button: fly back even if we never stopped following
   * (a scroll-zoom around the cursor can drift the map off you). */
  recenterKey: number
  /** The user dragged the map themselves - stop following. */
  onUserMove: () => void
}

/** While `following`, keeps the map centred on you (only on campus - the map
 * is bounded to it). Zooming is fine; dragging hands control to the user. */
export function FollowUser({ location, following, recenterKey, onUserMove }: FollowUserProps) {
  const map = useMap()
  // Fly (and zoom in) when following starts; after that just glide along.
  const locked = useRef(false)
  const lastRecenter = useRef(recenterKey)

  useMapEvents({ dragstart: onUserMove })

  useEffect(() => {
    if (!following) {
      locked.current = false
      return
    }
    if (lastRecenter.current !== recenterKey) {
      lastRecenter.current = recenterKey
      locked.current = false
    }
    const here = location.position
    if (!here || !isOnCampus(here)) return
    if (!locked.current) {
      map.flyTo(here, Math.max(map.getZoom(), FOLLOW_ZOOM), { duration: 0.8 })
      locked.current = true
    } else {
      map.panTo(here, { animate: true })
    }
  }, [map, following, recenterKey, location.position])

  return null
}

const TITLE: Record<CurrentLocation['status'], string> = {
  locating: 'Finding your location…',
  found: 'Re-center on my location',
  denied: 'Location is blocked - allow it in your browser settings',
  unavailable: "Your location isn't available",
}

type RecenterButtonProps = { location: CurrentLocation; following: boolean; onRecenter: () => void }

/**
 * Locate-me button, Google Maps style (Abeed, 2026-11-26).
 *
 * Always the same 34px square: black (card + ink icon) while the map is NOT
 * following you, blue while it is. Clicking flies to your location and starts
 * following; dragging the map (or opening a pin) goes back to black.
 *
 * Why: the old version grew into a wide "Re-center" pill whenever you were
 * not following, and the pill stretched left over the legend. A fixed square
 * can never reach the legend (which starts 56px from the right edge).
 *
 * Blue because it is the colour people expect from "my location" buttons and
 * no map pin uses it (pins are mint / pink / orange / lavender / yellow), so
 * it can't be mistaken for an event or incident.
 */
export function RecenterButton({ location, following, onRecenter }: RecenterButtonProps) {
  const ready = location.position !== null && isOnCampus(location.position)
  const title = !ready && location.position ? "You're not on campus" : TITLE[location.status]
  const active = following && ready
  const Icon = active ? LocateFixed : Locate
  return (
    <button
      type="button"
      onClick={onRecenter}
      disabled={!ready}
      aria-pressed={active}
      title={location.testing ? `${title} (testing: Place Riel)` : title}
      aria-label={title}
      // Sits just above Leaflet's bottom-right zoom control.
      className={cn(
        'absolute right-[10px] bottom-[104px] z-[1000] flex size-[34px] items-center justify-center rounded-md border-2 border-foreground shadow-hard',
        active ? 'bg-[#1a73e8] text-white' : 'bg-card text-foreground',
        ready && !active && 'hover:bg-brand-yellow hover:text-ink',
        !ready && 'cursor-not-allowed text-muted-foreground',
        location.status === 'locating' && 'animate-pulse',
      )}
    >
      <Icon className="size-5" aria-hidden="true" />
    </button>
  )
}
