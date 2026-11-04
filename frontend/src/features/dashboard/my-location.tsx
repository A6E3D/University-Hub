// Owner: Mir Shabab Hasnat. "You are here" on the dashboard map: a magenta
// dot - the one brand colour no pin uses, so it never reads as an event or
// incident - with a cream ring, a pulse and an accuracy circle, plus the
// locate-me button that flies the map to it.
import L from 'leaflet'
import { useMemo } from 'react'
import { Circle, Marker } from 'react-leaflet'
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

const TITLE: Record<CurrentLocation['status'], string> = {
  locating: 'Finding your location…',
  found: 'Go to my location',
  denied: 'Location is blocked - allow it in your browser settings',
  unavailable: "Your location isn't available",
}

export function LocateButton({ location, onLocate }: { location: CurrentLocation; onLocate: () => void }) {
  const ready = location.position !== null
  return (
    <button
      type="button"
      onClick={onLocate}
      disabled={!ready}
      title={location.testing ? 'Go to my location (testing: Place Riel)' : TITLE[location.status]}
      aria-label={TITLE[location.status]}
      // Sits just above Leaflet's bottom-right zoom control.
      className={cn(
        'absolute right-[10px] bottom-[104px] z-[1000] grid size-[34px] place-items-center rounded-md border-2 border-foreground bg-card text-lg shadow-hard',
        ready ? 'hover:bg-brand-yellow hover:text-ink' : 'cursor-not-allowed text-muted-foreground',
        location.status === 'locating' && 'animate-pulse',
      )}
    >
      ◎
    </button>
  )
}
