// Owner: Mir Shabab Hasnat. Map pins for the dashboard (design "01 Map
// dashboard"): events are circles (pink upcoming, mint live), incidents are
// orange squares; the selected pin is yellow with a pulse ring, the hovered
// one grows a little.
import L from 'leaflet'
import { useEffect } from 'react'
import { CircleMarker, GeoJSON, Marker, useMap } from 'react-leaflet'
import type { Building } from '@/types/building'
import { BUILDING_FOOTPRINT_STYLE, getBuildingFootprint } from './building-footprints'
import type { DashboardItem } from './items'

type Look = 'event' | 'live' | 'incident' | 'selected-event' | 'selected-incident'

const FILL: Record<Look, string> = {
  event: 'bg-brand-pink',
  live: 'bg-brand-mint',
  incident: 'bg-brand-orange',
  'selected-event': 'bg-brand-yellow',
  'selected-incident': 'bg-brand-yellow',
}

const icons = new Map<string, L.DivIcon>()

function pinIcon(look: Look, size: number): L.DivIcon {
  const key = `${look}:${size}`
  let icon = icons.get(key)
  if (!icon) {
    const square = look === 'incident' || look === 'selected-incident'
    const selected = look.startsWith('selected')
    const shape = square ? 'rounded-[5px]' : 'rounded-full'
    const ring = selected
      ? `<span class="pointer-events-none absolute inset-0 ${shape} bg-brand-yellow animate-[uh-pulse_1.6s_ease-out_infinite]"></span>`
      : ''
    icon = L.divIcon({
      className: 'uh-marker',
      html:
        `<div class="relative" style="width:${size}px;height:${size}px">${ring}` +
        `<div class="absolute inset-0 grid place-items-center border-2 border-ink font-mono font-medium text-ink shadow-[2px_2px_0_var(--ink)] ${shape} ${FILL[look]} ${selected ? 'text-[15px]' : 'text-xs'}">` +
        `${square ? '!' : 'E'}</div></div>`,
      iconSize: [size, size],
      iconAnchor: [size / 2, size / 2],
    })
    icons.set(key, icon)
  }
  return icon
}

function lookFor(item: DashboardItem, selected: boolean): Look {
  if (item.kind === 'incident') return selected ? 'selected-incident' : 'incident'
  if (selected) return 'selected-event'
  return item.event.is_happening_now ? 'live' : 'event'
}

type DashboardPinsProps = {
  items: DashboardItem[]
  buildings: Building[]
  selectedKey: string | null
  highlightedKeys: string[]
  selectedBuildingId: number | null
  hoverKey: string | null
  onSelect: (key: string) => void
  onSelectBuilding: (id: number) => void
}

export function DashboardPins({
  items,
  buildings,
  selectedKey,
  highlightedKeys,
  selectedBuildingId,
  hoverKey,
  onSelect,
  onSelectBuilding,
}: DashboardPinsProps) {
  const map = useMap()
  const highlighted = new Set(highlightedKeys)
  const selectedBuilding = buildings.find((building) => building.id === selectedBuildingId)
  const footprint = getBuildingFootprint(selectedBuilding?.code ?? null)
  const selected = items.find((item) => item.key === selectedKey)
  const selectedLatLng = selected?.latLng

  // Focus the selected item at street level, including when arriving from an event link.
  useEffect(() => {
    if (selectedLatLng) map.flyTo(selectedLatLng, Math.max(map.getZoom(), 18), { duration: 0.8 })
  }, [map, selectedLatLng])

  useEffect(() => {
    if (!selectedBuilding) return
    if (footprint) {
      const bounds = L.geoJSON(footprint).getBounds()
      if (bounds.isValid()) {
        map.flyToBounds(bounds, { padding: [72, 72], maxZoom: 19, duration: 0.7 })
        return
      }
    }
    map.flyTo([selectedBuilding.latitude, selectedBuilding.longitude], Math.max(map.getZoom(), 17), { duration: 0.6 })
  }, [footprint, map, selectedBuilding])

  return (
    <>
      {selectedBuilding && footprint && (
        <GeoJSON
          key={`building-footprint-${selectedBuilding.id}`}
          data={footprint}
          style={BUILDING_FOOTPRINT_STYLE}
          bubblingMouseEvents={false}
          eventHandlers={{ click: () => onSelectBuilding(selectedBuilding.id) }}
        />
      )}
      {selectedBuilding && !footprint && (
        <CircleMarker
          center={[selectedBuilding.latitude, selectedBuilding.longitude]}
          radius={9}
          pathOptions={BUILDING_FOOTPRINT_STYLE}
          interactive={false}
        />
      )}
      {items.map((item) => {
    if (!item.latLng) return null
    const isSelected = item.key === selectedKey
    const isHighlighted = isSelected || highlighted.has(item.key)
    const isHover = item.key === hoverKey
    const size = isSelected ? 36 : isHighlighted ? 34 : isHover ? 32 : 26
    return (
      <Marker
        key={item.key}
        position={item.latLng}
        icon={pinIcon(lookFor(item, isHighlighted), size)}
        zIndexOffset={isSelected ? 900 : isHighlighted ? 850 : isHover ? 800 : 0}
        eventHandlers={{ click: () => onSelect(item.key) }}
      />
    )
      })}
    </>
  )
}
