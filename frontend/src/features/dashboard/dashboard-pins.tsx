// Owner: Mir Shabab Hasnat. Map pins for the dashboard (design "01 Map
// dashboard"): events are circles (pink upcoming, mint live), incidents are
// orange squares; the selected pin is yellow with a pulse ring, the hovered
// one grows a little.
import L from 'leaflet'
import { useEffect } from 'react'
import { Marker, useMap } from 'react-leaflet'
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
  selectedKey: string | null
  hoverKey: string | null
  onSelect: (key: string) => void
}

export function DashboardPins({ items, selectedKey, hoverKey, onSelect }: DashboardPinsProps) {
  const map = useMap()
  const selected = items.find((item) => item.key === selectedKey)
  const selectedLatLng = selected?.latLng

  // Bring the selected pin into view (also when it's picked from the list).
  useEffect(() => {
    if (selectedLatLng) map.panTo(selectedLatLng, { animate: true })
  }, [map, selectedLatLng])

  return items.map((item) => {
    if (!item.latLng) return null
    const isSelected = item.key === selectedKey
    const isHover = item.key === hoverKey
    const size = isSelected ? 36 : isHover ? 32 : 26
    return (
      <Marker
        key={item.key}
        position={item.latLng}
        icon={pinIcon(lookFor(item, isSelected), size)}
        zIndexOffset={isSelected ? 900 : isHover ? 800 : 0}
        eventHandlers={{ click: () => onSelect(item.key) }}
      />
    )
  })
}
