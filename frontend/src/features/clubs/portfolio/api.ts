// Owner: Muhammad Abeed Hassan since 2026-11-24 (originally Harris Massroor).
// Client for the club portfolio endpoints. The old join/leave/remove-member
// calls were removed with the old page: Follow replaced Join, and the new page
// never lists followers by name, so there is no member to remove from it.
// (The backend keeps /join as an alias until every branch has switched.)
import httpClient from '@/http-client'
import type {
  ClubMedia,
  ClubPageUpdate,
  ClubPortfolioWithMembership,
  FollowResult,
  MediaReaction,
} from '@/features/clubs/portfolio/types'

export async function getClubPortfolio(clubId: number): Promise<ClubPortfolioWithMembership> {
  return (await httpClient.get<ClubPortfolioWithMembership>(`/clubs/${clubId}`)).data
}

/** Idempotent on the backend: following twice just returns the current state. */
export async function followClub(clubId: number): Promise<FollowResult> {
  return (await httpClient.post<FollowResult>(`/clubs/${clubId}/follow`)).data
}

export async function unfollowClub(clubId: number): Promise<FollowResult> {
  return (await httpClient.delete<FollowResult>(`/clubs/${clubId}/follow`)).data
}

/** Executives only. Returns the whole updated page, so the caller can replace
 * its state in one step instead of merging the patch itself. */
export async function updateClubPage(
  clubId: number,
  body: ClubPageUpdate,
): Promise<ClubPortfolioWithMembership> {
  return (await httpClient.patch<ClubPortfolioWithMembership>(`/clubs/${clubId}/page`, body)).data
}

// --- Gallery (writes: executives only, checked by the backend) -------------

/** Whole gallery in display order, optionally only one event's photos. */
export async function listClubMedia(clubId: number, eventId?: number): Promise<ClubMedia[]> {
  return (await httpClient.get<ClubMedia[]>(`/clubs/${clubId}/media`, { params: { event_id: eventId } })).data
}

/** Saves a photo record. The file itself is uploaded first (storage.ts). */
export async function addClubMedia(
  clubId: number,
  body: { url: string; caption?: string | null; event_id?: number | null },
): Promise<ClubMedia> {
  return (await httpClient.post<ClubMedia>(`/clubs/${clubId}/media`, body)).data
}

export async function updateClubMedia(
  clubId: number,
  mediaId: number,
  // `url` only for a cropped version of the same photo (see the backend's ClubMediaUpdate).
  body: { url?: string; caption?: string | null; event_id?: number | null },
): Promise<ClubMedia> {
  return (await httpClient.patch<ClubMedia>(`/clubs/${clubId}/media/${mediaId}`, body)).data
}

export async function deleteClubMedia(clubId: number, mediaId: number): Promise<void> {
  await httpClient.delete(`/clubs/${clubId}/media/${mediaId}`)
}

// --- Likes and saves (any signed-in user; idempotent on the backend) ---------

export async function setPhotoReaction(
  clubId: number,
  mediaId: number,
  kind: 'like' | 'save',
  on: boolean,
): Promise<MediaReaction> {
  const url = `/clubs/${clubId}/media/${mediaId}/${kind}`
  return (on ? await httpClient.post<MediaReaction>(url) : await httpClient.delete<MediaReaction>(url)).data
}
