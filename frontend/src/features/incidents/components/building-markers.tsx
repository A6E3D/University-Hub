// Owner: Mir Shabab Hasnat (S4). Campus buildings on the heat map; selecting
// one opens its unique-reporters summary (US-2.3A).
import { Marker } from 'react-leaflet'
import type { Building } from '@/types/building'
import { buildingIcon } from './pin-icons'

type BuildingMarkersProps = {
  buildings: Building[]
  selectedId: number | null
  onSelect: (id: number) => void
}

export function BuildingMarkers({ buildings, selectedId, onSelect }: BuildingMarkersProps) {
  return buildings.map((building) => (
    <Marker
      key={building.id}
      position={[building.latitude, building.longitude]}
      icon={buildingIcon(building.code ?? building.name.slice(0, 5).toUpperCase(), building.id === selectedId)}
      zIndexOffset={building.id === selectedId ? 900 : -100}
      title={building.name}
      alt={building.name}
      eventHandlers={{ click: () => onSelect(building.id) }}
    />
  ))
}
