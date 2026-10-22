// Owner: Harris Massroor (H2).
import axios from 'axios'
import { format, parseISO } from 'date-fns'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowUpRight,
  CalendarDays,
  UserMinus,
  Users,
} from 'lucide-react'
import { Page } from '@/components/page'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import {
  getClubPortfolio,
  joinClub,
  leaveClub,
  removeClubMember,
} from '@/features/clubs/portfolio/api'
import type {
  ClubPortfolioMember,
  ClubPortfolioWithMembership,
} from '@/features/clubs/portfolio/types'
import { useProfile } from '@/providers/profile-provider'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { toast } from 'sonner'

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
  events: ClubPortfolioWithMembership['upcoming_events']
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
  const { profile, isAdmin } = useProfile()
  const [request, setRequest] = useState<
    | { key: string; status: 'success'; portfolio: ClubPortfolioWithMembership }
    | { key: string; status: 'error'; error: unknown }
    | { key: string; status: 'invalid-id' }
    | null
  >(null)
  const [retryKey, setRetryKey] = useState(0)
  const [membershipBusy, setMembershipBusy] = useState(false)
  const [memberToRemove, setMemberToRemove] =
    useState<ClubPortfolioMember | null>(null)
  const [removalBusy, setRemovalBusy] = useState(false)
  const requestKey = `${id ?? ''}:${retryKey}`

  useEffect(() => {
    let active = true

    const clubId = Number(id)
    if (
      !/^\d+$/.test(id ?? '') ||
      !Number.isSafeInteger(clubId) ||
      clubId <= 0
    ) {
      Promise.resolve().then(() => {
        if (active) {
          setRequest({ key: requestKey, status: 'invalid-id' })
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

  if (request.status === 'invalid-id') {
    return (
      <Page title="Invalid club ID." eyebrow="Clubs · portfolio">
        <div
          role="alert"
          className="flex flex-col items-start gap-4 rounded-xl border-2 border-foreground bg-card p-6 shadow-hard-lg"
        >
          <p className="text-muted-foreground">
            Club IDs must be positive whole numbers. Check the ID and try again.
          </p>
          <Button render={<Link to="/clubs" />}>
            <ArrowLeft aria-hidden="true" />
            Back to clubs
          </Button>
        </div>
      </Page>
    )
  }

  if (request.status === 'error') {
    if (
      axios.isAxiosError(request.error) &&
      request.error.response?.status === 404
    ) {
      return (
        <Page title="Club ID not in use." eyebrow="Clubs · portfolio">
          <div
            role="alert"
            className="flex flex-col items-start gap-4 rounded-xl border-2 border-foreground bg-card p-6 shadow-hard-lg"
          >
            <p className="text-muted-foreground">
              Club ID {id} is not in use, or the club is unavailable to your
              account. Check the ID and try again.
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
  const clubId = Number(id)
  const isExecutive = portfolio.executives.some(
    (executive) => executive.user_id === profile?.id,
  )
  const canJoin = portfolio.status === 'approved' && !isExecutive

  const handleMembershipChange = async () => {
    if (membershipBusy) return

    setMembershipBusy(true)
    try {
      const result = portfolio.is_member
        ? await leaveClub(clubId)
        : await joinClub(clubId)
      const joined = !portfolio.is_member
      setRequest({
        key: requestKey,
        status: 'success',
        portfolio: {
          ...portfolio,
          is_member: joined,
          member_count: result.member_count,
          members: result.members,
        },
      })
      toast.success(joined ? 'You joined the club.' : 'You left the club.')
    } catch (error: unknown) {
      const message =
        axios.isAxiosError<{ detail?: string }>(error) &&
        typeof error.response?.data?.detail === 'string'
          ? error.response.data.detail
          : 'Could not update your club membership. Please try again.'
      toast.error(message)
    } finally {
      setMembershipBusy(false)
    }
  }

  const handleRemoveMember = async () => {
    if (!memberToRemove || removalBusy) return

    setRemovalBusy(true)
    try {
      const result = await removeClubMember(clubId, memberToRemove.user_id)
      setRequest({
        key: requestKey,
        status: 'success',
        portfolio: {
          ...portfolio,
          members: result.members,
          member_count: result.member_count,
          is_member:
            portfolio.is_member && memberToRemove.user_id !== profile?.id,
        },
      })
      toast.success(`${memberToRemove.full_name} was removed from the club.`)
      setMemberToRemove(null)
    } catch (error: unknown) {
      const message =
        axios.isAxiosError<{ detail?: string }>(error) &&
        typeof error.response?.data?.detail === 'string'
          ? error.response.data.detail
          : 'Could not remove this member. Please try again.'
      toast.error(message)
    } finally {
      setRemovalBusy(false)
    }
  }

  const pending = portfolio.status === 'pending'
  const rejected = portfolio.status === 'rejected'

  return (
    <Page
      title={portfolio.name}
      eyebrow="Clubs · portfolio"
      description={portfolio.description}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border-2 border-foreground bg-brand-lavender px-4 py-3 text-ink">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="lavender">{portfolio.category}</Badge>
          {portfolio.ratified_on && (
            <span className="font-mono text-xs uppercase">
              Ratified {formatDate(portfolio.ratified_on)}
            </span>
          )}
        </div>
        {isExecutive ? (
          <Badge variant="yellow">Executive</Badge>
        ) : (
          canJoin && (
            <Button
              variant={portfolio.is_member ? 'outline' : 'default'}
              onClick={handleMembershipChange}
              disabled={membershipBusy}
            >
              <Users aria-hidden="true" />
              {membershipBusy
                ? 'Updating…'
                : portfolio.is_member
                  ? 'Leave club'
                  : 'Join club'}
              <span aria-hidden="true">↗</span>
            </Button>
          )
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

      <Tabs defaultValue="executives" className="gap-5">
        <TabsList
          aria-label="Club portfolio sections"
          className="grid h-auto! min-h-24 w-full grid-cols-3 overflow-hidden rounded-xl shadow-hard-lg"
        >
          <TabsTrigger
            value="executives"
            className="min-h-20 flex-col gap-1 border-r-2 border-foreground bg-brand-lavender py-3 text-ink data-active:bg-foreground data-active:text-background sm:min-h-24"
          >
            <span className="text-display text-3xl sm:text-4xl">
              {portfolio.executives.length}
            </span>
            <span className="text-eyebrow">Executives</span>
          </TabsTrigger>
          <TabsTrigger
            value="members"
            className="min-h-20 flex-col gap-1 border-r-2 border-foreground bg-brand-mint py-3 text-ink data-active:bg-foreground data-active:text-background sm:min-h-24"
          >
            <span className="text-display text-3xl sm:text-4xl">
              {portfolio.member_count}
            </span>
            <span className="text-eyebrow">Members</span>
          </TabsTrigger>
          <TabsTrigger
            value="past-events"
            className="min-h-20 flex-col gap-1 bg-brand-pink py-3 text-ink data-active:bg-foreground data-active:text-background sm:min-h-24"
          >
            <span className="text-display text-3xl sm:text-4xl">
              {portfolio.past_events.length}
            </span>
            <span className="text-eyebrow">Past events</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="executives">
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
                      <span className="block truncate font-semibold">
                        {executive.full_name}
                      </span>
                      <span className="block truncate font-mono text-[11px] uppercase text-muted-foreground">
                        {executive.title || 'Executive'}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </TabsContent>

        <TabsContent value="members">
          <section className="overflow-hidden rounded-xl border-2 border-foreground bg-card shadow-hard-lg">
            <div className="border-b-2 border-foreground bg-brand-yellow px-5 py-4">
              <h2 className="text-display text-2xl">Club members</h2>
            </div>
            {portfolio.members.length === 0 ? (
              <p className="px-5 py-8 text-center font-mono text-xs uppercase text-muted-foreground">
                No members yet
              </p>
            ) : (
              <ul className="grid gap-3 p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-3">
                {portfolio.members.map((member) => (
                  <li
                    key={member.user_id}
                    className="flex min-w-0 items-center gap-3 rounded-lg border-2 border-foreground p-3"
                  >
                    <span
                      aria-hidden="true"
                      className="flex size-11 shrink-0 items-center justify-center rounded-full border-2 border-foreground bg-brand-mint font-display text-sm text-ink"
                    >
                      {getInitials(member.full_name)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">
                        {member.full_name}
                      </span>
                      <span className="mt-1 block">
                        <Badge
                          variant={
                            member.role === 'executive' ? 'yellow' : 'mint'
                          }
                        >
                          {member.role === 'executive'
                            ? member.title || 'Executive'
                            : 'Member'}
                        </Badge>
                      </span>
                    </span>
                    {isAdmin && member.role === 'member' && (
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        onClick={() => setMemberToRemove(member)}
                        aria-label={`Remove ${member.full_name} from this club`}
                      >
                        <UserMinus aria-hidden="true" />
                        <span className="hidden sm:inline">Remove</span>
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </TabsContent>

        <TabsContent value="past-events">
          <EventSection
            title="Past events"
            events={portfolio.past_events}
            emptyMessage={
              portfolio.upcoming_events.length === 0
                ? 'No events recorded yet'
                : 'No past events yet'
            }
            past
          />
        </TabsContent>
      </Tabs>

      <EventSection
        title="Coming up"
        events={portfolio.upcoming_events}
        emptyMessage={
          portfolio.past_events.length === 0
            ? 'No events recorded yet'
            : 'No upcoming events'
        }
      />

      <AlertDialog
        open={memberToRemove !== null}
        onOpenChange={(open) => {
          if (!open && !removalBusy) setMemberToRemove(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove this member?</AlertDialogTitle>
            <AlertDialogDescription>
              {memberToRemove
                ? `This will remove ${memberToRemove.full_name} from ${portfolio.name}. They can join again later.`
                : ''}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={removalBusy}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={handleRemoveMember}
              disabled={removalBusy}
            >
              {removalBusy ? 'Removing…' : 'Remove member'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Page>
  )
}
