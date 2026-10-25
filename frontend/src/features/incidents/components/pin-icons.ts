// Owner: Mir Shabab Hasnat (S3). Incident pin icons per docs/team-plan.md
// §6.3: 26px orange rounded squares (grey once resolved), 36px yellow with
// the uh-pulse ring when selected.
import L from 'leaflet'

/** `classes` sets the size and fill; pass full class names so Tailwind sees them. */
function pinIcon(size: number, classes: string, ring = false) {
  const half = size / 2
  return L.divIcon({
    className: 'uh-marker',
    html:
      `<div class="relative grid place-items-center rounded-[6px] border-2 border-ink font-mono text-xs font-bold text-ink shadow-[2px_2px_0_var(--ink)] ${classes}">` +
      (ring
        ? '<span class="pointer-events-none absolute -inset-1 rounded-[8px] border-2 border-ink animate-[uh-pulse_1.4s_ease-out_infinite]"></span>'
        : '') +
      '!</div>',
    iconSize: [size, size],
    iconAnchor: [half, half],
  })
}

export const OPEN_ICON = pinIcon(26, 'size-[26px] bg-brand-orange')
export const RESOLVED_ICON = pinIcon(26, 'size-[26px] bg-muted')
export const SELECTED_ICON = pinIcon(36, 'size-[36px] bg-brand-yellow', true)
