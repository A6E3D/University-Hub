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

// Buildings (US-2.3A): a lavender label with the building code, so they read
// differently from the square incident pins. Yellow when selected.
const buildingIcons = new Map<string, L.DivIcon>()

export function buildingIcon(code: string, selected: boolean): L.DivIcon {
  const key = `${code}:${selected}`
  let icon = buildingIcons.get(key)
  if (!icon) {
    const fill = selected ? 'bg-brand-yellow' : 'bg-brand-lavender'
    icon = L.divIcon({
      className: 'uh-marker',
      html: `<div class="flex h-[22px] w-[60px] items-center justify-center rounded-full border-2 border-ink font-mono text-[10px] font-bold text-ink shadow-[2px_2px_0_var(--ink)] ${fill}">${code}</div>`,
      iconSize: [60, 22],
      iconAnchor: [30, 11],
    })
    buildingIcons.set(key, icon)
  }
  return icon
}
