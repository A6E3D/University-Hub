// Owner: Muhammad Abeed Hassan. Contract from docs/team-plan.md §5.3 - only
// ever add fields, never rename/remove.

export type ClubStatus = 'pending' | 'approved' | 'rejected'

export type ClubCategory =
  | 'Academic'
  | 'Cultural'
  | 'Sports'
  | 'Arts'
  | 'Technology'
  | 'Social'
  | 'Volunteer'
  | 'Other'

/** POST /clubs */
export type ClubRequestCreate = {
  name: string
  description: string
  category: ClubCategory
  executives: { email: string; title: string }[]
}

/** GET /clubs */
export type ClubSummary = {
  id: number
  name: string
  category: ClubCategory
  description: string
  /** Old meaning (followers + executives). The cards show follower_count. */
  member_count: number
  executive_count: number
  // Directory redesign (additive on the backend):
  logo_url: string | null
  cover_url: string | null
  /** "#rrggbb" picked by the executives; used when there's no cover image. */
  cover_color: string | null
  /** Followers only, executives not counted (same number as the club page). */
  follower_count: number
  /** The signed-in user follows this club (drives the Following tab and tag). */
  is_following: boolean
  /** The signed-in user is an executive of it: no Follow button for them. */
  is_executive: boolean
  created_at: string | null
}

/** GET /clubs/requests/mine, GET /admin/clubs */
export type ClubRequest = {
  id: number
  name: string
  category: ClubCategory
  description: string
  status: ClubStatus
  rejection_reason: string | null
  /** Null once the requester's account is deleted; show "Former member". */
  requested_by: { id: string; full_name: string; email: string } | null
  executives: { user_id: string; full_name: string; email: string; title: string | null }[]
  created_at: string
  /** Who decided and when. Both null while the request is pending. */
  reviewed_by: { id: string; full_name: string; email: string } | null
  reviewed_at: string | null
}

export type ClubEventRef = { id: number; title: string; start_time: string }

/** GET /clubs/{id} - owner of the endpoint and page: Harris Massroor. */
export type ClubPortfolio = {
  id: number
  name: string
  description: string
  category: ClubCategory
  status: ClubStatus
  ratified_on: string | null
  executives: { user_id: string; full_name: string; title: string | null }[]
  member_count: number
  upcoming_events: ClubEventRef[]
  /** Newest first. */
  past_events: ClubEventRef[]
}

/** GET /admin/users */
export type AdminUser = {
  id: string
  email: string
  full_name: string
  role: 'user' | 'admin'
  executive_of: string[]
}
