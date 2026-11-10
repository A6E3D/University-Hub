// Owner: Muhammad Abeed Hassan. Loads what the event form's two dropdowns
// need - the clubs the caller can host for and the campus buildings - in
// parallel, so New and Edit show ONE loading state instead of two.
import { useCallback } from 'react'
import { listHostableClubs } from '@/features/events/api'
import { useRequest } from '@/features/events/use-request'
import { listBuildings } from '@/features/map/pin-placement/api'

export function useFormOptions() {
  // Stable reference: useRequest re-runs its effect whenever `load` changes.
  const load = useCallback(() => Promise.all([listHostableClubs(), listBuildings()]), [])
  return useRequest('event-form-options', load)
}
