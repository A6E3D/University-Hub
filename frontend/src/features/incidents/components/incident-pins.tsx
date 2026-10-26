// Owner: Mir Shabab Hasnat (S3). Clickable incident pins over the heat map.
import { Marker, useMapEvents } from 'react-leaflet'
import { OPEN_ICON, RESOLVED_ICON, SELECTED_ICON } from './pin-icons'
import type { HeatmapResponse } from '../types'

type Point = HeatmapResponse['points'][number]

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
