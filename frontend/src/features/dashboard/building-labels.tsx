// Owner: Mir Shabab Hasnat. Building names on the dashboard map, each with an
// icon for what the building is. Codes at campus zoom, full names once you
// zoom in. Labels hang just below the building's point so they never cover
// the event / incident pins sitting on it, and can be clicked to select it.
import L from 'leaflet'
import { Building2Icon } from 'lucide-react'
import { useState } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { Marker, useMapEvents } from 'react-leaflet'
import { BUILDING_ICONS_BY_CODE } from '@/lib/building-icons'
import type { Building } from '@/types/building'

/** Full names from this zoom in; codes below it. */
const NAME_ZOOM = 17

const escape = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)

const icons = new Map<string, L.DivIcon>()

function labelIcon(building: Building, full: boolean): L.DivIcon {
  const key = `${building.id}:${full}`
  let icon = icons.get(key)
  if (!icon) {
    const Icon = (building.code && BUILDING_ICONS_BY_CODE[building.code]) || Building2Icon
    const svg = renderToStaticMarkup(<Icon size={12} strokeWidth={2.25} aria-hidden />)
    const text = full ? building.name : (building.code ?? building.name)
    icon = L.divIcon({
      className: 'uh-marker',
      // Zero-size anchor at the building's point; the label is centred under
      // it with CSS, since its width depends on the text.
      html:
        '<div class="flex w-max -translate-x-1/2 translate-y-[15px] items-center gap-1 rounded-full border-[1.5px] border-ink bg-cream py-0.5 pr-2 pl-0.5 font-mono text-[10px] font-medium whitespace-nowrap text-ink uppercase shadow-[1.5px_1.5px_0_var(--ink)]">' +
        `<span class="grid size-[18px] place-items-center rounded-full bg-brand-lavender">${svg}</span>` +
        `${escape(text)}</div>`,
      iconSize: [0, 0],
      iconAnchor: [0, 0],
    })
    icons.set(key, icon)
  }
  return icon
}

export function BuildingLabels({
  buildings,
  onSelectBuilding,
}: {
  buildings: Building[]
  onSelectBuilding: (id: number) => void
}) {
  const map = useMapEvents({ zoomend: () => setZoom(map.getZoom()) })
  const [zoom, setZoom] = useState(() => map.getZoom())
  const full = zoom >= NAME_ZOOM

  return buildings.map((b) => (
    <Marker
      key={b.id}
      position={[b.latitude, b.longitude]}
      icon={labelIcon(b, full)}
      bubblingMouseEvents={false}
      eventHandlers={{ click: () => onSelectBuilding(b.id) }}
      // Under every pin and the you-are-here dot.
      zIndexOffset={-1000}
    />
  ))
}
