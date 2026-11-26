// Owner: Muhammad Abeed Hassan. Profile page endpoints (routers/profile.py),
// plus the existing PATCH /users/me (Shabab's) for name / major / year.
import httpClient from '@/http-client'
import type { ProfilePageData, ProfilePageUpdate } from '@/features/profile/types'
import type { ProfileFields, UserProfile } from '@/types/user'

export async function getProfilePage(): Promise<ProfilePageData> {
  return (await httpClient.get<ProfilePageData>('/users/me/page')).data
}

/** Profile picture and cover. */
export async function updateProfilePage(body: ProfilePageUpdate): Promise<void> {
  await httpClient.patch('/users/me/page', body)
}

/** Name, major (program) and year. Decision: reuses the onboarding wizard's
 * endpoint instead of a second way to edit the same fields. It replaces every
 * wizard field, so the caller sends the current values for the ones the
 * profile doesn't edit (pronouns, campus role, interests). */
export async function updateAccountDetails(profile: UserProfile, changes: Partial<ProfileFields>): Promise<void> {
  const body: ProfileFields = {
    full_name: profile.full_name,
    pronouns: profile.pronouns,
    campus_role: profile.campus_role,
    program: profile.program,
    year_of_study: profile.year_of_study,
    interests: profile.interests,
    ...changes,
  }
  await httpClient.patch('/users/me', body)
}
