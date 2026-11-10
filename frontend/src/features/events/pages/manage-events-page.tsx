// Owner: Muhammad Abeed Hassan (event management; backend by Borhan Uddin).
// /events/manage - every event (draft / published / cancelled) of the clubs
// the caller manages. The table itself lives in ManagedEventsPanel.
import { Link } from 'react-router-dom'
import { Page } from '@/components/page'
import { Button } from '@/components/ui/button'
import { ManagedEventsPanel } from '@/features/events/components/managed-events-panel'
import { useProfile } from '@/providers/profile-provider'

export function ManageEventsPage() {
  const { isClubAdmin } = useProfile()

  // UX gate only; GET /events/managed itself answers 403 to non-executives.
  if (!isClubAdmin) {
    return (
      <Page eyebrow="Events · manage" title="Club executives only.">
        <div className="flex max-w-xl flex-col items-start gap-3 rounded-xl border-2 border-foreground bg-card p-6 shadow-hard-lg">
          <p className="text-eyebrow text-[13px]">Only club admins can manage events</p>
          <p className="text-muted-foreground">
            Once a general admin approves your club, you and the club's other executives can manage its events here.
          </p>
          <Button variant="outline" render={<Link to="/clubs/new" />}>
            Request a club
          </Button>
        </div>
      </Page>
    )
  }

  return (
    <Page eyebrow="Events · manage" title="Your events.">
      <ManagedEventsPanel />
    </Page>
  )
}
