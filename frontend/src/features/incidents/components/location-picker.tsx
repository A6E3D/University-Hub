// Owner: Mir Shabab Hasnat (S1). Map tile for choosing where an incident
// happened: click to drop the pin, drag to adjust, or pick a building.
import L from 'leaflet'
import { useEffect } from 'react'
import { CircleMarker, GeoJSON, Marker, useMap, useMapEvents } from 'react-leaflet'
import { BuildingLabel } from '@/components/building-label'
import { CampusMap } from '@/components/map/campus-map'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { BUILDING_FOOTPRINT_STYLE, getBuildingFootprint } from '@/features/dashboard/building-footprints'
import { cn } from '@/lib/utils'
import type { Building } from '@/types/building'

export type LatLng = { latitude: number; longitude: number }

// The design's incident pin: an orange rounded square with a mono "!".
const incidentIcon = L.divIcon({
  className: 'uh-marker',
  html: '<div class="grid size-[30px] place-items-center rounded-[7px] border-2 border-ink bg-brand-orange font-mono text-sm font-bold text-ink shadow-[2px_2px_0_var(--ink)]">!</div>',
  iconSize: [30, 30],
  iconAnchor: [15, 15],
})

function ClickToPlace({ onPlace }: { onPlace: (point: LatLng) => void }) {
  useMapEvents({
    click: (event) => onPlace({ latitude: event.latlng.lat, longitude: event.latlng.lng }),
  })
  return null
}

function SelectedBuilding({ building }: { building: Building }) {
  const map = useMap()
  const geometry = getBuildingFootprint(building.code)

  useEffect(() => {
    if (geometry) {
      const bounds = L.geoJSON(geometry).getBounds()
      if (bounds.isValid()) {
        map.flyToBounds(bounds, { padding: [36, 36], maxZoom: 19, duration: 0.7 })
        return
      }
    }
    map.flyTo([building.latitude, building.longitude], Math.max(map.getZoom(), 17), { duration: 0.6 })
  }, [building, geometry, map])

  if (geometry) {
    return (
      <GeoJSON
        key={`report-building-footprint-${building.id}`}
        data={geometry}
        style={BUILDING_FOOTPRINT_STYLE}
        bubblingMouseEvents={false}
        interactive={false}
      />
    )
  }

  return (
    <CircleMarker
      center={[building.latitude, building.longitude]}
      radius={9}
      pathOptions={BUILDING_FOOTPRINT_STYLE}
      interactive={false}
    />
  )
}

type LocationPickerProps = {
  value: LatLng | null
  onChange: (value: LatLng) => void
  buildings: Building[]
  buildingId: number | null
  onBuildingChange: (id: number | null) => void
  invalid?: boolean
  id?: string
}

export function LocationPicker({
  value,
  onChange,
  buildings,
  buildingId,
  onBuildingChange,
  invalid,
  id,
}: LocationPickerProps) {
  const selectedBuilding = buildings.find((building) => building.id === buildingId) ?? null

  const handleBuilding = (nextId: number | null) => {
    onBuildingChange(nextId)
    const building = buildings.find((b) => b.id === nextId)
    if (!building) return
    // Picking a building before touching the map drops the pin on it.
    if (!value) onChange({ latitude: building.latitude, longitude: building.longitude })
  }

  const buildingItems = [
    { label: 'No specific building', value: null, code: null },
    ...buildings.map((b) => ({ label: b.name, value: b.id, code: b.code })),
  ]

  return (
    <div
      id={id}
      tabIndex={-1}
      aria-invalid={invalid || undefined}
      className={cn(
        'overflow-hidden rounded-lg border-2 border-foreground bg-background outline-none',
        invalid && 'border-destructive ring-3 ring-destructive/20',
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-foreground px-3 py-2">
        <span className="text-eyebrow text-muted-foreground">
          {value ? 'Pinned · drag to adjust' : 'Click the map to drop a pin'}
        </span>
        <Select items={buildingItems} value={buildingId} onValueChange={(next) => handleBuilding(next as number | null)}>
          <SelectTrigger size="sm" className="min-w-52 bg-card" aria-label="Building (optional)">
            <SelectValue placeholder="Building (optional)" />
          </SelectTrigger>
          <SelectContent>
            {buildingItems.map((item) => (
              <SelectItem key={item.value ?? 'none'} value={item.value}>
                <BuildingLabel
                  code={item.code}
                  name={item.value === null ? null : item.label}
                  fallback={item.label}
                />
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <CampusMap className="h-72 min-h-72">
        <ClickToPlace onPlace={onChange} />
        {selectedBuilding && <SelectedBuilding key={selectedBuilding.id} building={selectedBuilding} />}
        {value && (
          <Marker
            position={[value.latitude, value.longitude]}
            icon={incidentIcon}
            draggable
            eventHandlers={{
              dragend: (event) => {
                const { lat, lng } = (event.target as L.Marker).getLatLng()
                onChange({ latitude: lat, longitude: lng })
              },
            }}
          />
        )}
      </CampusMap>
    </div>
  )
}
