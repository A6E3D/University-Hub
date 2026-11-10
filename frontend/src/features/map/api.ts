// Owner: Borhan Uddin (B6). Typed call for the map core endpoint (§5.5).
// Abeed's pin placement calls live in pin-placement/api.ts.
import httpClient from '@/http-client'
import type { MapEventPin } from '@/features/map/types'

/** `from` / `to` are ISO timestamps; the backend returns events overlapping
 * that window (and never ones that have already ended). */
export async function listMapEvents(range: { from?: string; to?: string } = {}): Promise<MapEventPin[]> {
  return (await httpClient.get<MapEventPin[]>('/map/events', { params: range })).data
}
