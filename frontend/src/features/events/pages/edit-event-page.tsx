// Owner: Muhammad Abeed Hassan (event management; backend by Borhan Uddin).
// /events/:id/edit - same form as "new", pre-filled from GET /events/:id.
import { useCallback } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Page } from '@/components/page'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { getEvent } from '@/features/events/api'
import { EventForm } from '@/features/events/components/event-form'
import { apiErrorMessage, isNotFound } from '@/features/events/format'
import { useFormOptions } from '@/features/events/use-form-options'
import { useRequest } from '@/features/events/use-request'

const NOT_FOUND = new Error('not found')

export function EditEventPage() {
  const { id } = useParams()
  // A hand-typed /events/abc/edit is a "not found", not a request for NaN.
  const eventId = /^\d+$/.test(id ?? '') ? Number(id) : null

  const load = useCallback(() => (eventId === null ? Promise.reject(NOT_FOUND) : getEvent(eventId)), [eventId])
  const event = useRequest(`event-edit:${id}`, load)
  const options = useFormOptions()

  const failed = event.state.status === 'error' ? event.state : options.state.status === 'error' ? options.state : null
  const loading = event.state.status === 'loading' || options.state.status === 'loading'

  if (failed) {
    const notFound = failed.error === NOT_FOUND || isNotFound(failed.error)
    return (
      <Page eyebrow="Events · edit" title={notFound ? 'Event not found.' : "Couldn't load this event."}>
        <div role="alert" className="flex max-w-xl flex-col items-start gap-3 rounded-xl border-2 border-foreground bg-card p-6 shadow-hard-lg">
          <p className="text-muted-foreground">
            {notFound ? "This event doesn't exist, or you can't see it." : apiErrorMessage(failed.error, 'Check your connection and try again.')}
          </p>
          <div className="flex gap-2">
            {!notFound && (
              <Button
                onClick={() => {
                  event.retry()
                  options.retry()
                }}
              >
                Retry
              </Button>
            )}
            <Button variant="outline" render={<Link to="/events/manage" />}>
              ← Manage events
            </Button>
          </div>
        </div>
      </Page>
    )
  }

  if (loading || event.state.status !== 'success' || options.state.status !== 'success') {
    return (
      <Page eyebrow="Events · edit" title="Edit event.">
        <Skeleton className="h-[480px] w-full max-w-6xl rounded-xl" />
      </Page>
    )
  }

  const loaded = event.state.data
  // can_manage comes from the backend; a visitor who isn't an executive of
  // this event's club can still load published events, but must not edit them.
  if (!loaded.can_manage) {
    return (
      <Page eyebrow="Events · edit" title="Not your event.">
        <div className="flex max-w-xl flex-col items-start gap-3 rounded-xl border-2 border-foreground bg-card p-6 shadow-hard-lg">
          <p className="text-muted-foreground">
            {loaded.club
              ? `Only executives of ${loaded.club.name} can edit this event.`
              : "Events posted by students can't be edited."}
          </p>
          <Button variant="outline" render={<Link to={`/events/${loaded.id}`} />}>
            ← Back to the event
          </Button>
        </div>
      </Page>
    )
  }

  return (
    <Page eyebrow="Events · edit" title="Edit event.">
      {/* key: opening a different event resets the form's state completely. */}
      <EventForm key={loaded.id} event={loaded} clubs={options.state.data[0]} buildings={options.state.data[1]} />
    </Page>
  )
}
