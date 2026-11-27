// Owner: Borhan Uddin. Contract from docs/team-plan.md §5.5.

import type { ClubRef } from '@/features/events/types'

/** GET /map/events */
export type MapEventPin = {
  id: number
  title: string
  description: string
  start_time: string
  end_time: string
  location_text: string
  building_name: string | null
  latitude: number
  longitude: number
  is_free: boolean
  is_happening_now: boolean
  /** null for a student-posted event. */
  club: ClubRef | null
  can_manage: boolean
}
