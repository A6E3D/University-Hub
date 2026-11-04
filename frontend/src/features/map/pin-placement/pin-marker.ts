// Owner: Muhammad Abeed Hassan (A4).
import L from 'leaflet'

/** The draggable "+" pin shown while placing an event (pink = events). */
export const placementIcon = L.divIcon({
  className: 'uh-marker',
  html: '<div class="flex size-10 items-center justify-center rounded-full border-2 border-foreground bg-brand-pink font-mono text-2xl leading-none text-ink shadow-hard-sm">+</div>',
  iconSize: [40, 40],
  iconAnchor: [20, 20],
})
