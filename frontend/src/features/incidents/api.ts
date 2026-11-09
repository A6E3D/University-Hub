// Owner: Mir Shabab Hasnat. Typed calls for docs/team-plan.md §5.4.
import httpClient from '@/http-client'
import type { Building } from '@/types/building'
import type { HeatmapQuery } from './filters'
import type {
  AdminIncident,
  BuildingIncidentSummary,
  HeatmapResponse,
  IncidentCategory,
  IncidentCreate,
  IncidentCreated,
  IncidentDetail,
  IncidentListItem,
  MyIncident,
  ResolutionStatus,
  Vote,
  VoteResult,
} from './types'

export async function fetchCategories(): Promise<IncidentCategory[]> {
  return (await httpClient.get<IncidentCategory[]>('/incidents/categories')).data
}

export async function fetchBuildings(): Promise<Building[]> {
  return (await httpClient.get<Building[]>('/buildings')).data
}

export async function createIncident(body: IncidentCreate): Promise<IncidentCreated> {
  return (await httpClient.post<IncidentCreated>('/incidents', body)).data
}

export async function fetchMyIncidents(): Promise<MyIncident[]> {
  return (await httpClient.get<MyIncident[]>('/incidents/mine')).data
}

export async function fetchIncidents(query: HeatmapQuery = {}): Promise<IncidentListItem[]> {
  return (await httpClient.get<IncidentListItem[]>('/incidents', { params: query })).data
}

export async function fetchHeatmap(query: HeatmapQuery): Promise<HeatmapResponse> {
  return (await httpClient.get<HeatmapResponse>('/incidents/heatmap', { params: query })).data
}

export async function fetchIncident(id: number): Promise<IncidentDetail> {
  return (await httpClient.get<IncidentDetail>(`/incidents/${id}`)).data
}

export async function voteOnIncident(id: number, value: Vote): Promise<VoteResult> {
  return (await httpClient.put<VoteResult>(`/incidents/${id}/vote`, { value })).data
}

export async function fetchPendingIncidents(): Promise<AdminIncident[]> {
  return (await httpClient.get<AdminIncident[]>('/admin/incidents', { params: { moderation_status: 'pending' } })).data
}

export async function fetchApprovedIncidents(): Promise<AdminIncident[]> {
  return (await httpClient.get<AdminIncident[]>('/admin/incidents', { params: { moderation_status: 'approved' } })).data
}

export async function setIncidentStatus(id: number, status: ResolutionStatus): Promise<void> {
  await httpClient.patch(`/admin/incidents/${id}/status`, { resolution_status: status })
}

export async function approveIncident(id: number): Promise<void> {
  await httpClient.post(`/admin/incidents/${id}/approve`)
}

export async function deleteIncident(id: number): Promise<void> {
  await httpClient.delete(`/admin/incidents/${id}`)
}

export async function fetchBuildingSummary(buildingId: number, query: HeatmapQuery): Promise<BuildingIncidentSummary> {
  return (
    await httpClient.get<BuildingIncidentSummary>('/incidents/summary', { params: { building_id: buildingId, ...query } })
  ).data
}
