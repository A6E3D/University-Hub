export type UserRole = 'user' | 'admin'

export type CampusRole = 'student' | 'staff' | 'faculty' | 'other'
export type YearOfStudy = '1' | '2' | '3' | '4' | '5+' | 'grad'

/** Same as the club categories (backend api_types/users.py INTERESTS). */
export const INTERESTS = ['Academic', 'Cultural', 'Sports', 'Arts', 'Technology', 'Social', 'Volunteer', 'Other'] as const
export type Interest = (typeof INTERESTS)[number]

/** What the setup wizard collects (POST / PATCH /users/me). */
export type ProfileFields = {
  full_name: string
  pronouns: string | null
  campus_role: CampusRole | null
  program: string | null
  year_of_study: YearOfStudy | null
  interests: Interest[]
}

/** GET /users/me (docs/team-plan.md §5.1). */
export type UserProfile = {
  id: string
  email: string
  full_name: string
  role: UserRole
  /** True when the user is an executive of at least one approved club. */
  manages_clubs: boolean
  pronouns: string | null
  campus_role: CampusRole | null
  program: string | null
  year_of_study: YearOfStudy | null
  interests: Interest[]
  /** Null until the setup wizard is finished - RequireProfile sends them there. */
  onboarded_at: string | null
  created_at: string
  // Profile page (Abeed, 2026-11-25). Edited through PATCH /users/me/page.
  /** Profile picture; also shown in the top bar's account button. */
  avatar_url: string | null
  cover_url: string | null
}
