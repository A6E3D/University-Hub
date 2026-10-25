// Owner: Mir Shabab Hasnat. Contract from docs/team-plan.md §5.4.

export type Severity = 'low' | 'medium' | 'high'
export type ModerationStatus = 'pending' | 'approved' | 'rejected'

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
}

export type IncidentCreated = {
  id: number
  reference: string
  moderation_status: ModerationStatus
}

/** GET /incidents/heatmap */
export type HeatmapResponse = {
  count: number
  points: { id: number; latitude: number; longitude: number; severity: Severity; weight: number }[]
}

/** GET /incidents/{id} - never includes the reporter's identity. */
export type IncidentDetail = {
  id: number
  reference: string
  category: string
  severity: Severity
  reported_severity: Severity
  description: string
  occurred_at: string
  location_text: string | null
  building_name: string | null
  score: number
  my_vote: -1 | 0 | 1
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
  resolution_status: 'submitted' | 'in_progress' | 'resolved'
  is_anonymous: boolean
  created_at: string
}
