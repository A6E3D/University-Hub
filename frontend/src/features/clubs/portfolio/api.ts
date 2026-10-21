// Owner: Harris Massroor (H2).
import httpClient from '@/http-client'
import type { ClubPortfolio } from '@/features/clubs/types'

export async function getClubPortfolio(clubId: number): Promise<ClubPortfolio> {
  const response = await httpClient.get<ClubPortfolio>(`/clubs/${clubId}`)
  return response.data
}
