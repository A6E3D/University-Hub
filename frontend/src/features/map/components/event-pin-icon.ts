// Owner: Borhan Uddin (B6). Event pins per docs/team-plan.md §6.3: 26px
// circles with an "E", mint when live, pink when upcoming; the selected one is
// 36px yellow with the uh-pulse ring (keyframes in index.css).
import L from 'leaflet'

export type PinLook = 'live' | 'upcoming' | 'selected'

const FILL: Record<PinLook, string> = {
  live: 'bg-brand-mint',
  upcoming: 'bg-brand-pink',
  selected: 'bg-brand-yellow',
}

// Markers re-render often (hover, selection); reuse identical icons instead
// of building a new DOM template every time.
const cache = new Map<string, L.DivIcon>()

/**
 * `offset` shifts the drawn circle by that many pixels from the real
 * coordinate. It's used to fan out events that share a building, so the pin
 * stays exactly on the building's lat/lng at every zoom level but none of
 * them hides another.
 */
export function eventPinIcon(look: PinLook, size: number, offset: [number, number] = [0, 0]): L.DivIcon {
  const key = `${look}:${size}:${offset[0]}:${offset[1]}`
  let icon = cache.get(key)
  if (!icon) {
    const ring =
      look === 'selected'
        ? '<span class="pointer-events-none absolute inset-0 rounded-full bg-brand-yellow animate-[uh-pulse_1.6s_ease-out_infinite]"></span>'
        : ''
    icon = L.divIcon({
      className: 'uh-marker',
      html:
        `<div class="relative" style="width:${size}px;height:${size}px">${ring}` +
        `<div class="absolute inset-0 grid place-items-center rounded-full border-2 border-ink font-mono font-medium text-ink shadow-[2px_2px_0_var(--ink)] ${FILL[look]} ${look === 'selected' ? 'text-[15px]' : 'text-xs'}">E</div>` +
        '</div>',
      iconSize: [size, size],
      // The anchor is the point that sits on the coordinate; moving it the
      // opposite way moves the circle by `offset`.
      iconAnchor: [size / 2 - offset[0], size / 2 - offset[1]],
    })
    cache.set(key, icon)
  }
  return icon
}
