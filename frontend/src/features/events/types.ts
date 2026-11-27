// Owner: Borhan Uddin. Contract from docs/team-plan.md §5.2 - consumed by the
// map and the club portfolio, so only ever add fields, never rename/remove.

export type EventStatus = 'draft' | 'published' | 'cancelled'

export type ClubRef = { id: number; name: string }

export type EventCard = {
  id: number
  title: string
  poster_url: string | null
  start_time: string
  end_time: string
  location_text: string
  building_name: string | null
  cost: number
  is_free: boolean
  is_happening_now: boolean
  attendee_count: number
  /** null for an event a student posted without a club (/events/new). */
  club: ClubRef | null
}

export type EventDetail = EventCard & {
  description: string
  free_food: boolean
  what_to_bring: string | null
  building_id: number | null
  latitude: number | null
  longitude: number | null
  status: EventStatus
  can_manage: boolean
}
