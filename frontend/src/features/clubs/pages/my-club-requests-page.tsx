// Owner: Muhammad Abeed Hassan (A2).
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Page } from '@/components/page'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { errorMessage, listMyClubRequests } from '@/features/clubs/api'
import { STATUS_BADGE } from '@/features/clubs/status'
import type { ClubRequest } from '@/features/clubs/types'

function RequestCard({ request }: { request: ClubRequest }) {
  const badge = STATUS_BADGE[request.status]
  return (
    <li
      className="overflow-hidden rounded-xl border-2 border-foreground bg-card shadow-hard"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-foreground bg-brand-lavender px-5 py-2.5 text-ink">
        <span className="text-eyebrow">{request.category}</span>
        <Badge variant={badge.variant}>{badge.label}</Badge>
      </div>
      <div className="flex flex-col gap-3 p-5">
        <h2 className="text-display text-3xl">{request.name}</h2>
        <p className="line-clamp-3 text-muted-foreground">{request.description}</p>
        <div className="text-sm">
          <span className="text-eyebrow">Executives · </span>
          {request.executives.map((e) => (e.title ? `${e.full_name} (${e.title})` : e.full_name)).join(', ')}
        </div>
        {request.status === 'rejected' && (
          <div className="rounded-sm border-2 border-foreground bg-brand-red/30 p-3 text-sm">
            <div className="text-eyebrow mb-1">Reason</div>
            {request.rejection_reason ?? 'No reason was given.'}
          </div>
        )}
        {request.status === 'approved' && (
          <div className="flex flex-wrap gap-2">
            <Link to={`/clubs/${request.id}`} className={buttonVariants({ variant: 'outline' })}>
              View club page <span className="text-base leading-none">↗</span>
            </Link>
            {/* Decision: this is where a club's executives start. The club id
                rides in the URL so the event form opens with THIS club
                already chosen (see new-event-page.tsx). */}
            <Link to={`/events/new/club?club=${request.id}`} className={buttonVariants()}>
              Create event <span className="text-base leading-none">↗</span>
            </Link>
            <Link to="/events/manage" className={buttonVariants({ variant: 'outline' })}>
              Manage events
            </Link>
          </div>
        )}
        {request.status === 'rejected' && (
          <p className="text-sm text-muted-foreground">
            You can fix the issues and submit the same club name again.
          </p>
        )}
      </div>
    </li>
  )
}

export function MyClubRequestsPage() {
  const [requests, setRequests] = useState<ClubRequest[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let cancelled = false
    listMyClubRequests()
      .then((rows) => {
        if (cancelled) return
        setRequests(rows)
        setError(null)
      })
      .catch((e) => {
        if (!cancelled) setError(errorMessage(e, 'Could not load your requests.'))
      })
    return () => {
      cancelled = true
    }
  }, [reloadKey])

  const current = requests?.filter((r) => r.status === 'pending') ?? []
  const previous = requests?.filter((r) => r.status !== 'pending') ?? []

  return (
    <Page
      eyebrow="Clubs · your requests"
      title="My club requests."
      actions={
        <Link to="/clubs/new" className={buttonVariants()}>
          Request a new club <span className="text-base leading-none">↗</span>
        </Link>
      }
    >
      {error ? (
        <div className="flex flex-col items-start gap-3 rounded-xl border-2 border-foreground bg-card p-6 shadow-hard-lg">
          <p role="alert" className="text-eyebrow text-destructive">
            {error}
          </p>
          <Button
            variant="outline"
            onClick={() => {
              setError(null)
              setRequests(null)
              setReloadKey((k) => k + 1)
            }}
          >
            Try again
          </Button>
        </div>
      ) : requests === null ? (
        <div className="flex flex-col gap-4" aria-busy="true">
          <Skeleton className="h-36 w-full" />
          <Skeleton className="h-36 w-full" />
        </div>
      ) : requests.length === 0 ? (
        <div className="flex flex-col items-start gap-3 rounded-xl border-2 border-dashed border-foreground p-8">
          <div className="text-display text-3xl">No requests yet</div>
          <p className="text-muted-foreground">Start a club and it will show up here while it waits for approval.</p>
          <Link to="/clubs/new" className={buttonVariants({ size: 'lg' })}>
            Request a new club <span className="text-lg leading-none">↗</span>
          </Link>
        </div>
      ) : (
        <div className="flex flex-col gap-8">
          <section className="flex flex-col gap-4" aria-labelledby="current-requests">
            <h2 id="current-requests" className="text-eyebrow text-[13px]">
              Current requests ({current.length})
            </h2>
            {current.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nothing is waiting for approval right now.</p>
            ) : (
              <ul className="flex flex-col gap-4">
                {current.map((request) => (
                  <RequestCard key={request.id} request={request} />
                ))}
              </ul>
            )}
          </section>
          {previous.length > 0 && (
            <section className="flex flex-col gap-4" aria-labelledby="previous-requests">
              <h2 id="previous-requests" className="text-eyebrow text-[13px]">
                Previous requests ({previous.length})
              </h2>
              <ul className="flex flex-col gap-4">
                {previous.map((request) => (
                  <RequestCard key={request.id} request={request} />
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </Page>
  )
}
