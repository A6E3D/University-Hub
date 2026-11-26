// Owner: Muhammad Abeed Hassan. Contract types for the profile page
// (backend/src/backend/api_types/profile.py).
import type { ClubMedia, PhotoClub } from '@/features/clubs/portfolio/types'
import type { ClubSummary } from '@/features/clubs/types'

/** An upcoming or live event on my profile. */
export type ProfileEvent = {
  id: number
  title: string
  start_time: string
  end_time: string
  location_text: string
  /** First club photo of the event, else its poster, else null. */
  image_url: string | null
  club: PhotoClub
  /** I said "I'm going" on the event page. */
  going: boolean
  /** It's from a club I follow (an event can be both). */
  from_followed_club: boolean
}

/** A liked or saved photo: always carries its club (photos come from many). */
export type ProfilePhoto = ClubMedia & { club: PhotoClub }

/** GET /users/me/page - everything the profile shows, in one request. */
export type ProfilePageData = {
  /** "Your clubs": approved clubs I'm an executive of, A-Z. Empty if I run none. */
  managing: ClubSummary[]
  following: ClubSummary[]
  /** "Clubs you might like": my interest categories, not followed yet. */
  suggested: ClubSummary[]
  /** Upcoming and live, soonest first. The page splits them. */
  events: ProfileEvent[]
  /** Newest like first. */
  liked: ProfilePhoto[]
  /** Newest save first. Private to me. */
  saved: ProfilePhoto[]
}

/** PATCH /users/me/page. Partial: only what changed; null clears. */
export type ProfilePageUpdate = Partial<{
  avatar_url: string | null
  cover_url: string | null
}>
