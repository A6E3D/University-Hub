// Owner: Harris Massroor (H2).
import axios from 'axios'
import { format, parseISO } from 'date-fns'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowUpRight, CalendarDays } from 'lucide-react'
import { Page } from '@/components/page'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { getClubPortfolio } from '@/features/clubs/portfolio/api'
import type { ClubPortfolio } from '@/features/clubs/types'

function formatDate(value: string) {
  return format(parseISO(value), 'MMM d, yyyy')
}

function getInitials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()
}

function PortfolioLoading() {
  return (
    <div className="flex flex-col gap-6" aria-label="Loading club portfolio">
      <Skeleton className="h-14 w-2/3 max-w-lg" />
      <Skeleton className="h-24 w-full" />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {Array.from({ length: 3 }, (_, index) => (
          <Skeleton key={index} className="h-28" />
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Skeleton className="h-64" />
        <Skeleton className="h-64" />
      </div>
    </div>
  )
}

function EventSection({
  title,
  events,
  emptyMessage,
  past = false,
}: {
  title: string
  events: ClubPortfolio['upcoming_events']
  emptyMessage: string
  past?: boolean
}) {
  return (
    <section className="overflow-hidden rounded-xl border-2 border-foreground bg-card shadow-hard-lg">
      <div className="flex items-center justify-between gap-3 border-b-2 border-foreground px-5 py-4">
        <h2 className="text-display text-2xl">{title}</h2>
        <Badge variant={past ? 'lavender' : 'pink'}>{events.length} events</Badge>
      </div>
      {events.length === 0 ? (
        <p className="px-5 py-8 text-center font-mono text-xs uppercase text-muted-foreground">
          {emptyMessage}
        </p>
      ) : (
        <ul className="divide-y divide-line">
          {events.map((event) => (
            <li key={event.id}>
              <Link
                to={`/events/${event.id}`}
                className="group flex min-w-0 items-center gap-3 px-4 py-3 transition-colors hover:bg-accent sm:px-5"
              >
                <span
                  className={`flex size-10 shrink-0 items-center justify-center rounded-sm border-2 border-foreground ${
                    past ? 'bg-muted text-muted-foreground' : 'bg-brand-pink text-ink'
                  }`}
                >
                  <CalendarDays aria-hidden="true" className="size-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{event.title}</span>
                  <span className="mt-0.5 block font-mono text-[11px] uppercase text-muted-foreground">
                    {formatDate(event.start_time)}
                  </span>
                </span>
                <ArrowUpRight
                  aria-hidden="true"
                  className="size-5 shrink-0 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export function ClubPortfolioPage() {
  const { id } = useParams<{ id: string }>()
  const [request, setRequest] = useState<
    | { key: string; status: 'success'; portfolio: ClubPortfolio }
    | { key: string; status: 'error'; error: unknown }
    | null
  >(null)
  const [retryKey, setRetryKey] = useState(0)
  const requestKey = `${id ?? ''}:${retryKey}`

  useEffect(() => {
    let active = true

    const clubId = Number(id)
    if (!Number.isSafeInteger(clubId) || clubId <= 0) {
      Promise.resolve().then(() => {
        if (active) {
          setRequest({
            key: requestKey,
            status: 'error',
            error: { response: { status: 404 } },
          })
        }
      })
      return () => {
        active = false
      }
    }

    getClubPortfolio(clubId)
      .then((result) => {
        if (active) {
          setRequest({ key: requestKey, status: 'success', portfolio: result })
        }
      })
      .catch((requestError: unknown) => {
        if (active) {
          setRequest({ key: requestKey, status: 'error', error: requestError })
        }
      })

    return () => {
      active = false
    }
  }, [id, requestKey])

  if (!request || request.key !== requestKey) {
    return (
      <Page title="Club portfolio." eyebrow="Clubs · portfolio">
        <PortfolioLoading />
      </Page>
    )
  }

  if (request.status === 'error') {
    if (
      axios.isAxiosError(request.error) &&
      request.error.response?.status === 404
    ) {
      return (
        <Page title="Club not found." eyebrow="Clubs · portfolio">
          <div className="flex flex-col items-start gap-4 rounded-xl border-2 border-foreground bg-card p-6 shadow-hard-lg">
            <p className="text-muted-foreground">
              This club portfolio isn’t available.
            </p>
            <Button render={<Link to="/clubs" />}>
              <ArrowLeft aria-hidden="true" />
              Back to clubs
            </Button>
          </div>
        </Page>
      )
    }

    return (
      <Page title="Couldn't load this club." eyebrow="Clubs · portfolio">
        <div
          role="alert"
          className="flex flex-col items-start gap-4 rounded-xl border-2 border-foreground bg-card p-6 shadow-hard-lg"
        >
          <p className="text-muted-foreground">
            The portfolio couldn’t be loaded. Check your connection and try again.
          </p>
          <Button onClick={() => setRetryKey((key) => key + 1)}>
            Try again <span aria-hidden="true">↗</span>
          </Button>
        </div>
      </Page>
    )
  }

  const portfolio = request.portfolio

  const pending = portfolio.status === 'pending'
  const rejected = portfolio.status === 'rejected'

  return (
    <Page
      title={portfolio.name}
      eyebrow="Clubs · portfolio"
      description={portfolio.description}
    >
      <div className="flex flex-wrap items-center gap-2 rounded-lg border-2 border-foreground bg-brand-lavender px-4 py-3 text-ink">
        <Badge variant="lavender">{portfolio.category}</Badge>
        {portfolio.ratified_on && (
          <span className="font-mono text-xs uppercase">
            Ratified {formatDate(portfolio.ratified_on)}
          </span>
        )}
      </div>

      {(pending || rejected) && (
        <div
          role="status"
          className={`rounded-lg border-2 border-foreground px-4 py-3 font-mono text-xs uppercase ${
            pending ? 'bg-brand-yellow text-ink' : 'bg-brand-red text-ink'
          }`}
        >
          {pending
            ? 'This club request is pending admin approval.'
            : 'This club request was not approved.'}
        </div>
      )}

      <section
        aria-label="Club statistics"
        className="grid grid-cols-1 overflow-hidden rounded-xl border-2 border-foreground shadow-hard-lg sm:grid-cols-3"
      >
        <div className="border-b-2 border-foreground bg-brand-lavender p-4 text-ink sm:border-r-2 sm:border-b-0">
          <div className="text-display text-4xl">{portfolio.executives.length}</div>
          <div className="text-eyebrow">Executives</div>
        </div>
        <div className="border-b-2 border-foreground bg-brand-mint p-4 text-ink sm:border-r-2 sm:border-b-0">
          <div className="text-display text-4xl">{portfolio.member_count}</div>
          <div className="text-eyebrow">Members</div>
        </div>
        <div className="bg-brand-pink p-4 text-ink">
          <div className="text-display text-4xl">{portfolio.past_events.length}</div>
          <div className="text-eyebrow">Past events</div>
        </div>
      </section>

      <section className="overflow-hidden rounded-xl border-2 border-foreground bg-card shadow-hard-lg">
        <div className="border-b-2 border-foreground bg-brand-yellow px-5 py-4">
          <h2 className="text-display text-2xl">The executives</h2>
        </div>
        {portfolio.executives.length === 0 ? (
          <p className="px-5 py-8 text-center font-mono text-xs uppercase text-muted-foreground">
            No executives listed yet
          </p>
        ) : (
          <ul className="grid gap-3 p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-3">
            {portfolio.executives.map((executive) => (
              <li
                key={executive.user_id}
                className="flex min-w-0 items-center gap-3 rounded-lg border-2 border-foreground p-3"
              >
                <span
                  aria-hidden="true"
                  className="flex size-11 shrink-0 items-center justify-center rounded-full border-2 border-foreground bg-brand-yellow font-display text-sm text-ink"
                >
                  {getInitials(executive.full_name)}
                </span>
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{executive.full_name}</span>
                  <span className="block truncate font-mono text-[11px] uppercase text-muted-foreground">
                    {executive.title || 'Executive'}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <EventSection
          title="Coming up"
          events={portfolio.upcoming_events}
          emptyMessage="No upcoming events"
        />
        <EventSection
          title="Past events"
          events={portfolio.past_events}
          emptyMessage="No events recorded yet"
          past
        />
      </div>
    </Page>
  )
}
