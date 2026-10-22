// Owner: Harris Massroor (H3).
import type { ClubPortfolio } from '@/features/clubs/types'

export type ClubPortfolioMember = {
  user_id: string
  full_name: string
  role: 'executive' | 'member'
  title: string | null
  joined_on: string
}

export type ClubPortfolioWithMembership = ClubPortfolio & {
  is_member: boolean
  members: ClubPortfolioMember[]
}

export type ClubMembershipResult = {
  member_count: number
  members: ClubPortfolioMember[]
}
