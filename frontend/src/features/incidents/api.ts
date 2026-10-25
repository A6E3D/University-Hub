// Owner: Mir Shabab Hasnat. Typed calls for docs/team-plan.md §5.4.
import httpClient from '@/http-client'
import type { Building } from '@/types/building'
import type { HeatmapQuery } from './filters'
import type { HeatmapResponse, IncidentCategory, IncidentCreate, IncidentCreated, MyIncident } from './types'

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

export async function fetchHeatmap(query: HeatmapQuery): Promise<HeatmapResponse> {
  return (await httpClient.get<HeatmapResponse>('/incidents/heatmap', { params: query })).data
}
