// Owner: Muhammad Abeed Hassan. Endpoints from docs/team-plan.md §5.3.
import { isAxiosError } from 'axios'
import httpClient from '@/http-client'
import type {
  AdminUser,
  ClubCategory,
  ClubRequest,
  ClubRequestCreate,
  ClubStatus,
  ClubSummary,
} from '@/features/clubs/types'

export const CLUB_CATEGORIES: ClubCategory[] = [
  'Academic',
  'Cultural',
  'Sports',
  'Arts',
  'Technology',
  'Social',
  'Volunteer',
  'Other',
]

export async function createClubRequest(body: ClubRequestCreate): Promise<ClubRequest> {
  return (await httpClient.post<ClubRequest>('/clubs', body)).data
}

export async function listClubs(params: { q?: string; category?: ClubCategory | null }): Promise<ClubSummary[]> {
  const query = { q: params.q || undefined, category: params.category || undefined }
  return (await httpClient.get<ClubSummary[]>('/clubs', { params: query })).data
}

export async function listMyClubRequests(): Promise<ClubRequest[]> {
  return (await httpClient.get<ClubRequest[]>('/clubs/requests/mine')).data
}

export async function listClubRequests(status: ClubStatus): Promise<ClubRequest[]> {
  return (await httpClient.get<ClubRequest[]>('/admin/clubs', { params: { status } })).data
}

export async function approveClubRequest(id: number): Promise<ClubRequest> {
  return (await httpClient.post<ClubRequest>(`/admin/clubs/${id}/approve`)).data
}

export async function rejectClubRequest(id: number, reason: string): Promise<ClubRequest> {
  return (await httpClient.post<ClubRequest>(`/admin/clubs/${id}/reject`, { reason })).data
}

export async function searchUsers(q: string): Promise<AdminUser[]> {
  return (await httpClient.get<AdminUser[]>('/admin/users', { params: { q: q || undefined } })).data
}

type ValidationItem = { loc: (string | number)[]; msg: string }

/** Pulls FastAPI's 422 `detail` list apart into per-field messages, keyed by
 * the body field (`name`, `description`, `category`) or `executives.<index>`. */
export function fieldErrors(error: unknown): Record<string, string> {
  if (!isAxiosError(error) || error.response?.status !== 422) return {}
  const detail: unknown = error.response.data?.detail
  if (!Array.isArray(detail)) return {}
  const out: Record<string, string> = {}
  for (const item of detail as ValidationItem[]) {
    const [, field, index] = item.loc
    const key = field === 'executives' && typeof index === 'number' ? `executives.${index}` : String(field)
    out[key] ??= item.msg
  }
  return out
}

/** A human message for a failed request: the API's own `detail` when it is a
 * string (403 / 404 / 409 ...), otherwise the fallback. */
export function errorMessage(error: unknown, fallback: string): string {
  if (isAxiosError(error)) {
    if (!error.response) return 'Can’t reach the server. Check your connection and try again.'
    const detail: unknown = error.response.data?.detail
    if (typeof detail === 'string') return detail
    // FastAPI's field-shaped 422s: [{ loc, msg, type }]. Show the first message,
    // without Pydantic's "Value error, " prefix.
    if (Array.isArray(detail) && typeof detail[0]?.msg === 'string') {
      return detail[0].msg.replace(/^Value error, /, '')
    }
    if (error.response.status === 403) return 'You don’t have permission to do that.'
    if (error.response.status === 409) return 'That conflicts with the current state. Refresh and try again.'
  }
  return fallback
}

export function httpStatus(error: unknown): number | null {
  return isAxiosError(error) ? (error.response?.status ?? null) : null
}
