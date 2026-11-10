// Owner: Muhammad Abeed Hassan. Admin -> Events: a general admin can see,
// publish and cancel ANY club's events (docs/team-plan.md: admins manage any
// event), e.g. to take down something inappropriate without being an
// executive of that club. Same table as /events/manage, so the two can't differ.
import { ManagedEventsPanel } from '@/features/events/components/managed-events-panel'

export function EventsTab() {
  return <ManagedEventsPanel />
}
