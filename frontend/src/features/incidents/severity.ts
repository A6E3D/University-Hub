// Owner: Mir Shabab Hasnat. Severity / status presentation shared by the
// incident pages (colour = meaning, docs/team-plan.md §6.1).
import type { ModerationStatus, ResolutionStatus, Severity } from './types'

export const SEVERITIES: Severity[] = ['low', 'medium', 'high']

export const SEVERITY_LABEL: Record<Severity, string> = { low: 'Low', medium: 'Medium', high: 'High' }

export const SEVERITY_BADGE: Record<Severity, 'mint' | 'yellow' | 'red'> = {
  low: 'mint',
  medium: 'yellow',
  high: 'red',
}

/** Pressed-state colour for the Low / Medium / High segmented control. */
export const SEVERITY_PRESSED: Record<Severity, string> = {
  low: 'data-pressed:bg-brand-mint data-pressed:text-ink aria-pressed:bg-brand-mint aria-pressed:text-ink',
  medium: 'data-pressed:bg-brand-yellow data-pressed:text-ink aria-pressed:bg-brand-yellow aria-pressed:text-ink',
  high: 'data-pressed:bg-brand-red data-pressed:text-ink aria-pressed:bg-brand-red aria-pressed:text-ink',
}

export const MODERATION_LABEL: Record<ModerationStatus, string> = {
  pending: 'Pending',
  approved: 'Approved',
  rejected: 'Rejected',
}

export const MODERATION_BADGE: Record<ModerationStatus, 'yellow' | 'mint' | 'red'> = {
  pending: 'yellow',
  approved: 'mint',
  rejected: 'red',
}

export const RESOLUTION_STEPS: { value: ResolutionStatus; label: string }[] = [
  { value: 'submitted', label: 'Submitted' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'resolved', label: 'Resolved' },
]
