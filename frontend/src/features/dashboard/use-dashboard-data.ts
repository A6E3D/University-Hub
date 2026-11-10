// Owner: Mir Shabab Hasnat. Loads everything the map dashboard needs in
// parallel: upcoming events, approved incidents and the buildings (events are
// pinned on their building until the map pins API (B5) returns coordinates).
import { useCallback, useEffect, useState } from 'react'
import { listEvents } from '@/features/events/api'
import { fetchBuildings, fetchHeatmap } from '@/features/incidents/api'
import type { Building } from '@/types/building'
import type { DashboardItem } from './items'

/** The building's spot, nudged round a small ring for each extra event there
 * so pins in the same building don't sit exactly on top of each other. */
function spread(building: Building, seen: Map<number, number>): [number, number] {
  const n = seen.get(building.id) ?? 0
  seen.set(building.id, n + 1)
  if (n === 0) return [building.latitude, building.longitude]
  const angle = n * 2.4 // golden-angle-ish, so the ring never lines up
  return [building.latitude + 0.00022 * Math.cos(angle), building.longitude + 0.00035 * Math.sin(angle)]
}

type State ={ items: DashboardItem[]; buildings: Building[]; loading: boolean; error: boolean }

export function useDashboardData() {
  const [state, setState] = useState<State>({ items: [], buildings: [], loading: true, error: false })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    Promise.all([listEvents(), fetchHeatmap({}), fetchBuildings()]).then(
      ([events, heatmap, buildings]) => {
        if (cancelled) return
        const byName = new Map(buildings.map((b) => [b.name, b]))
        const perBuilding = new Map<number, number>()
        const items: DashboardItem[] = [
          ...events.map((event): DashboardItem => {
            const building = event.building_name ? byName.get(event.building_name) : undefined
            return { kind: 'event', key: `e${event.id}`, latLng: building ? spread(building, perBuilding) : null, event }
          }),
          ...heatmap.points.map(
            (incident): DashboardItem => ({
              kind: 'incident',
              key: `i${incident.id}`,
              latLng: [incident.latitude, incident.longitude],
              incident,
            }),
          ),
        ]
        setState({ items, buildings, loading: false, error: false })
      },
      () => !cancelled && setState((s) => ({ ...s, loading: false, error: true })),
    )
    return () => {
      cancelled = true
    }
  }, [attempt])

  useEffect(() => {
    const nextEnd = state.items
      .filter((item) => item.kind === 'event')
      .map((item) => Date.parse(item.event.end_time))
      .filter((endTime) => endTime > Date.now())
      .reduce<number | null>((earliest, endTime) => (earliest === null || endTime < earliest ? endTime : earliest), null)
    if (nextEnd === null) return

    const timer = setTimeout(() => setAttempt((n) => n + 1), Math.max(0, nextEnd - Date.now() + 100))
    return () => clearTimeout(timer)
  }, [state.items])

  const reload = useCallback(() => setAttempt((n) => n + 1), [])
  return { ...state, reload }
}
