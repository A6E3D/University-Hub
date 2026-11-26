// Owner: Muhammad Abeed Hassan since 2026-11-24 (originally Harris Massroor).
// Contract types for GET /clubs/{id} and the club page redesign endpoints
// (backend/src/backend/api_types/club_portfolio.py). Decisions behind each
// field: docs/club-page-decisions.md.
import type { ClubPortfolio } from '@/features/clubs/types'

export type ClubPortfolioMember = {
  user_id: string
  full_name: string
  role: 'executive' | 'member'
  title: string | null
  joined_on: string
}

/** Upcoming events carry time, place and status; past events only date and
 * photo count (plan decision: time and place stop mattering once it's over). */
export type PortfolioEvent = {
  id: number
  title: string
  start_time: string
  end_time: string | null
  location_text: string | null
  /** Cancelled upcoming events stay on the page, crossed out. */
  status: 'published' | 'cancelled'
  photo_count: number
  /** Card picture: the club's first photo tagged to this event, else the
   * event's poster, else null (placeholder). */
  image_url: string | null
}

export type ClubMedia = {
  id: number
  url: string
  caption: string | null
  event_id: number | null
  sort_order: number
  created_at: string
  /** Public count. liked_by_me / saved_by_me are about the signed-in user. */
  like_count: number
  liked_by_me: boolean
  /** Private bookmark; only this user sees what they saved. */
  saved_by_me: boolean
  /** Only on the profile page, where photos come from many clubs: which club
   * (and event) each one belongs to. The club page leaves these out because
   * every photo there is from that club. */
  club?: PhotoClub
  event?: { id: number; title: string; start_time: string } | null
}

/** Enough of a club to label a photo with its name and logo. */
export type PhotoClub = {
  id: number
  name: string
  category: ClubPortfolio['category']
  logo_url: string | null
}

/** Result of like / unlike / save / unsave: the server's real state after. */
export type MediaReaction = {
  media_id: number
  like_count: number
  liked_by_me: boolean
  saved_by_me: boolean
}

export type ClubPortfolioWithMembership = Omit<ClubPortfolio, 'upcoming_events' | 'past_events'> & {
  is_member: boolean
  /** Still returned by the backend for the old page; the new page never shows
   * it (followers are a number, never a list of names). To be dropped. */
  members: ClubPortfolioMember[]
  upcoming_events: PortfolioEvent[]
  past_events: PortfolioEvent[]
  logo_url: string | null
  cover_url: string | null
  /** "#rrggbb" picked with the colour wheel; used only when there's no cover. */
  cover_color: string | null
  about: string | null
  instagram_url: string | null
  facebook_url: string | null
  /** null for viewers when the executives hid it. */
  contact_email: string | null
  contact_email_public: boolean
  /** Followers only - executives are not counted. */
  follower_count: number
  is_following: boolean
  /** True only for this club's executives (never general admins). A UI hint:
   * the backend re-checks on every write. */
  can_edit: boolean
  gallery_preview: ClubMedia[]
  photo_count: number
}

export type FollowResult = { is_following: boolean; follower_count: number }

/** PATCH /clubs/{id}/page. Partial: send only what changed. null or "" clears
 * a field (except description, which can be changed but not removed). */
export type ClubPageUpdate = Partial<{
  description: string
  about: string | null
  logo_url: string | null
  cover_url: string | null
  cover_color: string | null
  instagram_url: string | null
  facebook_url: string | null
  contact_email: string | null
  contact_email_public: boolean
}>
