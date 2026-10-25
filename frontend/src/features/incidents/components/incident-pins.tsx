// Owner: Mir Shabab Hasnat (S3). Clickable incident pins over the heat map,
// styled per docs/team-plan.md §6.3: 26px orange rounded squares (grey once
// resolved), 36px yellow with the uh-pulse ring when selected.
import L from 'leaflet'
import { Marker, useMapEvents } from 'react-leaflet'
import type { HeatmapResponse } from '../types'

type Point = HeatmapResponse['points'][number]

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

const OPEN_ICON = pinIcon(26, 'size-[26px] bg-brand-orange')
const RESOLVED_ICON = pinIcon(26, 'size-[26px] bg-muted')
const SELECTED_ICON = pinIcon(36, 'size-[36px] bg-brand-yellow', true)

type IncidentPinsProps = {
  points: Point[]
  selectedId: number | null
  onSelect: (id: number) => void
}

export function IncidentPins({ points, selectedId, onSelect }: IncidentPinsProps) {
  return points.map((point) => (
    <Marker
      key={point.id}
      position={[point.latitude, point.longitude]}
      icon={
        point.id === selectedId ? SELECTED_ICON : point.resolution_status === 'resolved' ? RESOLVED_ICON : OPEN_ICON
      }
      zIndexOffset={point.id === selectedId ? 1000 : 0}
      title="View incident"
      eventHandlers={{ click: () => onSelect(point.id) }}
    />
  ))
}

/** Reports the map's zoom level on mount and after every zoom. */
export function ZoomWatcher({ onZoom }: { onZoom: (zoom: number) => void }) {
  const map = useMapEvents({ zoomend: () => onZoom(map.getZoom()) })
  return null
}
