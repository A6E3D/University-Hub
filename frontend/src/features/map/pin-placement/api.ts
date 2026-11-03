// Owner: Muhammad Abeed Hassan (A4). Endpoints from docs/team-plan.md §5.5.
import httpClient from '@/http-client'
import type { Building } from '@/types/building'

export type PlaceableEvent = {
  id: number
  title: string
  status: 'draft' | 'published'
  start_time: string
  end_time: string
  location_text: string
  building_id: number | null
  latitude: number | null
  longitude: number | null
  club: { id: number; name: string }
}

export async function listPlaceableEvents(): Promise<PlaceableEvent[]> {
  return (await httpClient.get<PlaceableEvent[]>('/map/events/placeable')).data
}

export async function listBuildings(): Promise<Building[]> {
  return (await httpClient.get<Building[]>('/buildings')).data
}

export async function saveEventLocation(
  eventId: number,
  location: { latitude: number; longitude: number; building_id: number | null },
): Promise<PlaceableEvent> {
  return (await httpClient.patch<PlaceableEvent>(`/map/events/${eventId}/location`, location)).data
}
