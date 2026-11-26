// Owner: Mir Shabab Hasnat. Building names on the dashboard map, each with an
// icon for what the building is. Codes at campus zoom, full names once you
// zoom in. Labels hang just below the building's point so they never cover
// the event / incident pins sitting on it, and can be clicked to select it.
// A building with recent "Activity now" / "Incident now" signals gets a count
// badge after its name ("3 active · 1 incident").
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

/** Signals from the last 12 h nearest to one building. */
export type SignalCounts = { activity: number; incident: number }

const icons = new Map<string, L.DivIcon>()

function countBadge(counts: SignalCounts | undefined): string {
  if (!counts) return ''
  const parts = [
    counts.activity > 0 && `<span class="rounded-full bg-brand-lavender px-1.5">${counts.activity} active</span>`,
    counts.incident > 0 &&
      `<span class="rounded-full bg-brand-orange px-1.5">${counts.incident} incident${counts.incident === 1 ? '' : 's'}</span>`,
  ].filter(Boolean)
  return parts.length ? `<span class="ml-0.5 flex items-center gap-0.5 font-bold">${parts.join('·')}</span>` : ''
}

function labelIcon(building: Building, full: boolean, counts: SignalCounts | undefined): L.DivIcon {
  const key = `${building.id}:${full}:${counts?.activity ?? 0}:${counts?.incident ?? 0}`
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
        `${escape(text)}${countBadge(counts)}</div>`,
      iconSize: [0, 0],
      iconAnchor: [0, 0],
    })
    icons.set(key, icon)
  }
  return icon
}

export function BuildingLabels({
  buildings,
  counts,
  onSelectBuilding,
}: {
  buildings: Building[]
  /** By building id; buildings without signals can be left out. */
  counts?: Map<number, SignalCounts>
  onSelectBuilding: (id: number) => void
}) {
  const map = useMapEvents({ zoomend: () => setZoom(map.getZoom()) })
  const [zoom, setZoom] = useState(() => map.getZoom())
  const full = zoom >= NAME_ZOOM

  return buildings.map((b) => (
    <Marker
      key={b.id}
      position={[b.latitude, b.longitude]}
      icon={labelIcon(b, full, counts?.get(b.id))}
      bubblingMouseEvents={false}
      eventHandlers={{ click: () => onSelectBuilding(b.id) }}
      // Under every pin and the you-are-here dot.
      zIndexOffset={-1000}
    />
  ))
}
