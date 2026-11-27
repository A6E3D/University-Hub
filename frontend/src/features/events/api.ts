// Owner: Borhan Uddin. Typed calls for every events endpoint (§5.2), using
// the shared httpClient (it attaches the Supabase login token).
import httpClient from '@/http-client'
import type { ClubRef, EventCard, EventDetail } from '@/features/events/types'

export type CostFilter = 'all' | 'free' | 'paid'

/** Body of POST /events and PUT /events/{id} (EventWrite on the backend). */
export type EventWriteBody = {
  club_id: number
  title: string
  description: string
  start_time: string
  end_time: string
  cost: number
  poster_url: string | null
  free_food: boolean
  what_to_bring: string | null
  location_text: string
  building_id: number | null
}

/**
 * AMT-1.1A: Event API functions
 * Provides API functions for managing events, including retrieving event
 * listings and details, creating and updating events, and publishing or
 * cancelling events. Also provides access to events managed by the current
 * user and clubs that can host events.
  * Retrieves a list of events with optional cost and search filters.
  */
export async function listEvents(params: { cost?: CostFilter; q?: string } = {}): Promise<EventCard[]> {
  const query: Record<string, string> = {}
  if (params.cost && params.cost !== 'all') query.cost = params.cost
  if (params.q?.trim()) query.q = params.q.trim()
  return (await httpClient.get<EventCard[]>('/events', { params: query })).data
}

export async function getEvent(id: number): Promise<EventDetail> {
  return (await httpClient.get<EventDetail>(`/events/${id}`)).data
}

export async function listManagedEvents(): Promise<EventDetail[]> {
  return (await httpClient.get<EventDetail[]>('/events/managed')).data
}

export async function listMyEvents(): Promise<EventDetail[]> {
  return (await httpClient.get<EventDetail[]>('/events/mine')).data
}

export async function isSignedUpForEvent(id: number): Promise<boolean> {
  return (await httpClient.get<boolean>(`/events/${id}/signup`)).data
}

export async function signUpForEvent(id: number): Promise<EventCard> {
  return (await httpClient.post<EventCard>(`/events/${id}/signup`)).data
}

export async function listHostableClubs(): Promise<ClubRef[]> {
  return (await httpClient.get<ClubRef[]>('/events/hostable-clubs')).data
}

export async function createEvent(body: EventWriteBody): Promise<EventDetail> {
  return (await httpClient.post<EventDetail>('/events', body)).data
}

/** Body of POST /events/student (StudentEventWrite): a student's event, no club. */
export type StudentEventBody = {
  title: string
  description: string
  start_time: string
  end_time: string
  latitude: number
  longitude: number
  building_id: number | null
  location_text: string | null
}

/** Any student posts an event with no club; it's published straight away. */
export async function createStudentEvent(body: StudentEventBody): Promise<EventDetail> {
  return (await httpClient.post<EventDetail>('/events/student', body)).data
}

export async function updateEvent(id: number, body: EventWriteBody): Promise<EventDetail> {
  return (await httpClient.put<EventDetail>(`/events/${id}`, body)).data
}

export async function publishEvent(id: number): Promise<EventDetail> {
  return (await httpClient.post<EventDetail>(`/events/${id}/publish`)).data
}

export async function cancelEvent(id: number): Promise<EventDetail> {
  return (await httpClient.post<EventDetail>(`/events/${id}/cancel`)).data
}
