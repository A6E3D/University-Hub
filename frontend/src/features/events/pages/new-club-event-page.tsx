// Owner: Muhammad Abeed Hassan (event management; backend by Borhan Uddin).
// /events/new/club - a club executive creates an event for their club, as a
// draft, optionally publishing it at once. (Students' quick "something's
// happening here" form is /events/new.)
import { Link, useSearchParams } from 'react-router-dom'
import { Page } from '@/components/page'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { EventForm } from '@/features/events/components/event-form'
import { apiErrorMessage } from '@/features/events/format'
import { useFormOptions } from '@/features/events/use-form-options'
import { useProfile } from '@/providers/profile-provider'

export function NewClubEventPage() {
  const { isClubAdmin } = useProfile()
  const { state, retry } = useFormOptions()
  // /events/new/club?club=12 opens the form with that club chosen (links from the
  // club side). It's only a default: EventForm ignores an id that isn't one
  // of the caller's hostable clubs, so a hand-edited URL can't pick a club
  // they don't manage (and the backend would 403 it anyway).
  const clubParam = Number(useSearchParams()[0].get('club'))

  // UX gate only - the backend is the real check (403 "Only club executives
  // can manage events"). It just saves non-executives from a form that can
  // never be submitted.
  if (!isClubAdmin) return <NotAllowed />

  return (
    <Page eyebrow="Events · new club event" title="Put it on the map.">
      {state.status === 'loading' && <Skeleton className="h-[480px] w-full max-w-6xl rounded-xl" />}

      {state.status === 'error' && (
        <div role="alert" className="flex max-w-xl flex-col items-start gap-3 rounded-xl border-2 border-foreground bg-card p-6 shadow-hard-lg">
          <p className="text-eyebrow text-destructive">{apiErrorMessage(state.error, "The form couldn't be loaded.")}</p>
          <Button variant="outline" onClick={retry}>
            Retry
          </Button>
        </div>
      )}

      {state.status === 'success' && state.data[0].length === 0 && (
        // A general admin approves club requests; until then nobody hosts events.
        <div className="flex max-w-xl flex-col items-start gap-3 rounded-xl border-2 border-dashed border-foreground bg-card p-6">
          <p className="text-eyebrow text-[13px]">No club to host for yet</p>
          <p className="text-muted-foreground">
            You can create events once a general admin approves your club request. Then you can manage the
            club's events automatically.
          </p>
          <Button variant="outline" render={<Link to="/clubs/requests" />}>
            View my club requests
          </Button>
        </div>
      )}

      {state.status === 'success' && state.data[0].length > 0 && (
        <EventForm clubs={state.data[0]} buildings={state.data[1]} defaultClubId={clubParam || undefined} />
      )}
    </Page>
  )
}

function NotAllowed() {
  return (
    <Page eyebrow="Events · new club event" title="Club executives only.">
      <div className="flex max-w-xl flex-col items-start gap-3 rounded-xl border-2 border-foreground bg-card p-6 shadow-hard-lg">
        <p className="text-muted-foreground">Only club executives can create events. Request a club to get started.</p>
        <Button variant="outline" render={<Link to="/clubs/new" />}>
          Request a club
        </Button>
      </div>
    </Page>
  )
}
