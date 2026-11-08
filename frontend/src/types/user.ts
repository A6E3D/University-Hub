export type UserRole = 'user' | 'admin'

/** GET /users/me (docs/team-plan.md §5.1). */
export type UserProfile = {
  id: string
  email: string
  full_name: string
  role: UserRole
  /** True when the user is an executive of at least one approved club. */
  manages_clubs: boolean
  created_at: string
}
