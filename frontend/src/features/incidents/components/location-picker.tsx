// Owner: Mir Shabab Hasnat (S1). Map tile for choosing where an incident
// happened: click to drop the pin, drag to adjust, or pick a building.
import L, { type LatLngTuple } from 'leaflet'
import { useEffect, useState } from 'react'
import { Marker, useMap, useMapEvents } from 'react-leaflet'
import { CampusMap } from '@/components/map/campus-map'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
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

/** Flies the map to `target` whenever it changes (a new object each time). */
function FlyTo({ target }: { target: { center: LatLngTuple } | null }) {
  const map = useMap()
  useEffect(() => {
    if (target) map.flyTo(target.center, Math.max(map.getZoom(), 17), { duration: 0.6 })
  }, [map, target])
  return null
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
  const [flyTarget, setFlyTarget] = useState<{ center: LatLngTuple } | null>(null)

  const handleBuilding = (nextId: number | null) => {
    onBuildingChange(nextId)
    const building = buildings.find((b) => b.id === nextId)
    if (!building) return
    setFlyTarget({ center: [building.latitude, building.longitude] })
    // Picking a building before touching the map drops the pin on it.
    if (!value) onChange({ latitude: building.latitude, longitude: building.longitude })
  }

  const buildingItems = [
    { label: 'No specific building', value: null },
    ...buildings.map((b) => ({ label: b.name, value: b.id })),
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
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <CampusMap className="h-72 min-h-72">
        <ClickToPlace onPlace={onChange} />
        <FlyTo target={flyTarget} />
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
