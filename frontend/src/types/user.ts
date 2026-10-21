export type UserRole = 'user' | 'admin'

/** GET /users/me (docs/team-plan.md §5.1). */
export type UserProfile = {
  id: string
  email: string
  full_name: string
  role: UserRole
  is_club_admin: boolean
  created_at: string
}
