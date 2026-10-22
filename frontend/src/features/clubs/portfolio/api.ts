// Owner: Harris Massroor (H2).
import httpClient from '@/http-client'
import type {
  ClubMembershipResult,
  ClubPortfolioWithMembership,
} from '@/features/clubs/portfolio/types'

export async function getClubPortfolio(
  clubId: number,
): Promise<ClubPortfolioWithMembership> {
  const response = await httpClient.get<ClubPortfolioWithMembership>(
    `/clubs/${clubId}`,
  )
  return response.data
}

export async function joinClub(clubId: number): Promise<ClubMembershipResult> {
  const response = await httpClient.post<ClubMembershipResult>(
    `/clubs/${clubId}/join`,
  )
  return response.data
}

export async function leaveClub(clubId: number): Promise<ClubMembershipResult> {
  const response = await httpClient.delete<ClubMembershipResult>(
    `/clubs/${clubId}/join`,
  )
  return response.data
}

export async function removeClubMember(
  clubId: number,
  memberUserId: string,
): Promise<ClubMembershipResult> {
  const response = await httpClient.delete<ClubMembershipResult>(
    `/clubs/${clubId}/members/${memberUserId}`,
  )
  return response.data
}
