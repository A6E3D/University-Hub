// Owner: Borhan Uddin. Status pill: mint "Happening now" (AT-1.1A) or paper
// "Upcoming"; drafts and cancelled events (only club admins see them) get
// their own pills.
import { Badge } from '@/components/ui/badge'
import type { EventStatus } from '@/features/events/types'

export function EventStatusBadge({
  isHappeningNow,
  status = 'published',
}: {
  isHappeningNow: boolean
  status?: EventStatus
}) {
  if (status === 'draft') return <Badge variant="yellow">Draft</Badge>
  if (status === 'cancelled') return <Badge variant="red">Cancelled</Badge>
  if (isHappeningNow) return <Badge variant="mint">Happening now</Badge>
  return <Badge>Upcoming</Badge>
}
