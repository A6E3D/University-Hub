// Owner: Mir Shabab Hasnat. Everything the map dashboard shows is one of
// these: an event (pink, mint when live) or an open incident (orange).
import type { EventCard } from '@/features/events/types'
import type { HeatmapResponse } from '@/features/incidents/types'
import type { Building } from '@/types/building'

export type IncidentPoint = HeatmapResponse['points'][number]

export type DashboardItem =
  | { kind: 'event'; key: string; latLng: [number, number] | null; event: EventCard }
  | { kind: 'incident'; key: string; latLng: [number, number]; incident: IncidentPoint }

export type DashboardFilter = 'all' | 'events' | 'live' | 'incidents'

export const FILTERS: { value: DashboardFilter; label: string; dot: string }[] = [
  { value: 'all', label: 'All', dot: 'bg-card' },
  { value: 'events', label: 'Events', dot: 'bg-brand-pink' },
  { value: 'live', label: 'Live now', dot: 'bg-brand-mint' },
  { value: 'incidents', label: 'Incidents', dot: 'bg-brand-orange' },
]

export const isOpen = (incident: IncidentPoint) => incident.resolution_status !== 'resolved'

export function matchesFilter(item: DashboardItem, filter: DashboardFilter): boolean {
  switch (filter) {
    case 'all':
      return item.kind === 'event' || isOpen(item.incident)
    case 'events':
      return item.kind === 'event'
    case 'live':
      return item.kind === 'event' && item.event.is_happening_now
    case 'incidents':
      return item.kind === 'incident' && isOpen(item.incident)
  }
}

export function matchesSearch(item: DashboardItem, query: string): boolean {
  const q = query.trim().toLowerCase()
  if (!q) return true
  const fields =
    item.kind === 'event'
      ? [item.event.title, item.event.club.name, item.event.building_name, item.event.location_text]
      : [item.incident.category, item.incident.building_name, item.incident.location_text]
  return fields.some((field) => field?.toLowerCase().includes(q))
}

export function nearestBuilding(buildings: Building[], [lat, lng]: [number, number]): Building | null {
  let best: Building | null = null
  let bestDistance = Infinity
  for (const b of buildings) {
    // Longitude degrees are ~0.6 the length of latitude degrees up here.
    const d = Math.hypot(b.latitude - lat, (b.longitude - lng) * 0.6)
    if (d < bestDistance) {
      bestDistance = d
      best = b
    }
  }
  return best
}
