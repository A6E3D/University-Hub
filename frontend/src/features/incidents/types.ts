// Owner: Mir Shabab Hasnat. Contract from docs/team-plan.md §5.4.

export type Severity = 'low' | 'medium' | 'high'
export type ModerationStatus = 'pending' | 'approved' | 'rejected'
export type ResolutionStatus = 'submitted' | 'in_progress' | 'resolved'

export type IncidentCategory = { id: number; name: string; is_dangerous: boolean }

/** POST /incidents */
export type IncidentCreate = {
  occurred_at: string
  category_id: number
  severity: Severity
  description: string
  latitude: number
  longitude: number
  building_id?: number | null
  location_text?: string | null
  is_anonymous?: boolean
  report_type?: 'quick' | 'form'
}

export type IncidentCreated = {
  id: number
  reference: string
  moderation_status: ModerationStatus
}

/** GET /incidents - approved reports for the community table. */
export type IncidentListItem = {
  id: number
  reference: string
  category: string
  severity: Severity
  description: string
  occurred_at: string
  building_name: string | null
  location_text: string | null
  resolution_status: ResolutionStatus
  /** The original report plus everyone who said "I see this too". */
  reports: number
}

/** GET /incidents/heatmap */
export type HeatmapResponse = {
  count: number
  points: {
    id: number
    latitude: number
    longitude: number
    severity: Severity
    weight: number
    resolution_status: ResolutionStatus
    category: string
    building_name: string | null
    location_text: string | null
    occurred_at: string
  }[]
}

/** GET /incidents/{id} - never includes the reporter's identity. */
export type IncidentDetail = {
  id: number
  reference: string
  category: string
  is_dangerous: boolean
  severity: Severity
  reported_severity: Severity
  description: string
  occurred_at: string
  location_text: string | null
  building_name: string | null
  latitude: number
  longitude: number
  moderation_status: ModerationStatus
  resolution_status: ResolutionStatus
  created_at: string
  score: number
  upvotes: number
  downvotes: number
  my_vote: Vote
}

export type Vote = -1 | 0 | 1

/** PUT /incidents/{id}/vote */
export type VoteResult = { score: number; my_vote: Vote; severity: Severity }

/** GET /admin/incidents - reporter_name is "Anonymous" for anonymous reports. */
export type AdminIncident = {
  id: number
  reference: string
  category: string
  severity: Severity
  reported_severity: Severity
  description: string
  occurred_at: string
  location_text: string | null
  building_name: string | null
  latitude: number
  longitude: number
  reporter_name: string
  is_anonymous: boolean
  report_type: 'quick' | 'form'
  moderation_status: ModerationStatus
  resolution_status: ResolutionStatus
  created_at: string
}

/** GET /incidents/summary */
export type BuildingIncidentSummary = {
  building: { id: number; name: string }
  total_reports: number
  unique_reporters: number
}

/** GET /incidents/mine - the caller's own reports, any status. */
export type MyIncident = {
  id: number
  reference: string
  category: string
  severity: Severity
  reported_severity: Severity
  description: string
  occurred_at: string
  location_text: string | null
  building_name: string | null
  moderation_status: ModerationStatus
  resolution_status: ResolutionStatus
  is_anonymous: boolean
  created_at: string
}
