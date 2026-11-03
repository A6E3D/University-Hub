// Owner: Muhammad Abeed Hassan. Status colours: Pending = yellow, Approved = mint, Rejected = red.
import type { ClubStatus } from '@/features/clubs/types'

export const STATUS_BADGE: Record<ClubStatus, { label: string; variant: 'yellow' | 'mint' | 'red' }> = {
  pending: { label: 'Pending approval', variant: 'yellow' },
  approved: { label: 'Approved', variant: 'mint' },
  rejected: { label: 'Rejected', variant: 'red' },
}
