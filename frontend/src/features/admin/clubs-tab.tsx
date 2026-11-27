// Owner: Muhammad Abeed Hassan (A3). The club-request review queue.
//
// Data comes from useAdminOverview (all three status lists, loaded once by the
// admin page), so the pill counts, the tab badge and the stat strip all agree.
import { useState } from 'react'
import { formatDistanceToNow, parseISO } from 'date-fns'
import { CheckIcon, TriangleAlertIcon } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import type { AdminOverview } from '@/features/admin/use-admin-overview'
import { approveClubRequest, errorMessage, httpStatus, rejectClubRequest } from '@/features/clubs/api'
import { CATEGORY_BANNER } from '@/features/clubs/category'
import { STATUS_BADGE } from '@/features/clubs/status'
import type { ClubRequest, ClubStatus } from '@/features/clubs/types'
import { cn } from '@/lib/utils'

type Mode = 'review' | 'approve' | 'reject'

const FILTERS: { value: ClubStatus; label: string }[] = [
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
]

/** Ready-made rejection reasons: one click fills the box (still editable).
 * Rejections get faster and the wording stays consistent between admins. */
const CANNED_REASONS = [
  'A club with this purpose already exists - consider joining it.',
  'The description is too vague. Please explain what the club does and who it is for.',
  'This is not a student organization.',
  'Please list the club’s current student executives.',
]

/** Pending requests older than this are flagged as waiting too long. */
const OVERDUE_DAYS = 3

const formatDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { dateStyle: 'medium' })
/** "2 days ago". The full date is in the cell's tooltip (title). */
const ago = (iso: string) => formatDistanceToNow(parseISO(iso), { addSuffix: true })
const ageDays = (iso: string) => (Date.now() - new Date(iso).getTime()) / 86_400_000

/** Lower-cased name without punctuation and filler words, so "The Chess Club",
 * "Chess Society" and "chess" all compare as "chess". */
const nameKey = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, '')
    .split(/\s+/)
    .filter((w) => w && !['the', 'club', 'society', 'association', 'team', 'of', 'usask', 'university'].includes(w))
    .join(' ')

function CategoryPill({ category }: { category: ClubRequest['category'] }) {
  return (
    <span
      className={cn(
        'inline-block rounded-full border-[1.5px] border-foreground px-2.5 py-0.5 font-mono text-xs text-ink uppercase',
        CATEGORY_BANNER[category as keyof typeof CATEGORY_BANNER] ?? 'bg-muted',
      )}
    >
      {category}
    </span>
  )
}

export function ClubsTab({ overview }: { overview: AdminOverview }) {
  const { clubs, error, reload, applyDecision } = overview
  const [filter, setFilter] = useState<ClubStatus>('pending')
  const [selected, setSelected] = useState<ClubRequest | null>(null)
  const [mode, setMode] = useState<Mode>('review')
  const [reason, setReason] = useState('')
  const [reasonError, setReasonError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const requests = clubs?.[filter] ?? null

  const openReview = (request: ClubRequest) => {
    setSelected(request)
    setMode('review')
    setReason('')
    setReasonError(null)
  }

  const close = () => {
    if (busy) return
    setSelected(null)
  }

  const handleConflict = (e: unknown) => {
    toast.error(errorMessage(e, 'Something went wrong.'))
    // Someone else decided it first (409) or it was removed (404): reload the lists.
    if (httpStatus(e) === 409 || httpStatus(e) === 404) {
      setSelected(null)
      reload()
    }
  }

  const approve = async () => {
    if (!selected) return
    setBusy(true)
    try {
      const done = await approveClubRequest(selected.id)
      applyDecision(done)
      setSelected(null)
      toast.success(`${done.name} approved`, {
        description: 'Its executives can now manage the club’s events.',
      })
    } catch (e) {
      handleConflict(e)
    } finally {
      setBusy(false)
    }
  }

  const reject = async () => {
    if (!selected) return
    if (!reason.trim()) {
      setReasonError('Give the requester a reason')
      return
    }
    setBusy(true)
    try {
      const done = await rejectClubRequest(selected.id, reason.trim())
      applyDecision(done)
      setSelected(null)
      toast.success(`${done.name} rejected`)
    } catch (e) {
      handleConflict(e)
    } finally {
      setBusy(false)
    }
  }

  // Duplicate check for the review dialog: another approved or pending club
  // whose name reduces to the same key, or contains the other's key.
  const similar = (() => {
    if (!selected || !clubs) return []
    const key = nameKey(selected.name)
    if (!key) return []
    return [...clubs.approved, ...clubs.pending].filter((c) => {
      if (c.id === selected.id) return false
      const other = nameKey(c.name)
      return other !== '' && (other === key || other.includes(key) || key.includes(other))
    })
  })()

  const showDecision = filter !== 'pending'

  return (
    <div className="flex flex-col gap-4">
      <ToggleGroup
        aria-label="Filter requests by status"
        value={[filter]}
        onValueChange={(value: string[]) => {
          const next = value[value.length - 1] as ClubStatus | undefined
          if (next && next !== filter) setFilter(next)
        }}
      >
        {FILTERS.map((f) => (
          <ToggleGroupItem key={f.value} value={f.value} variant="outline" size="sm">
            {f.label}
            {clubs && <span className="font-mono text-xs opacity-70">{clubs[f.value].length}</span>}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>

      {error ? (
        <div className="flex flex-col items-start gap-3 rounded-xl border-2 border-foreground bg-card p-6 shadow-hard-lg">
          <p role="alert" className="text-eyebrow text-destructive">
            {error}
          </p>
          <Button variant="outline" onClick={reload}>
            Try again
          </Button>
        </div>
      ) : requests === null ? (
        // Skeleton rows shaped like the table, so the page doesn't jump when data arrives.
        <Table aria-busy="true" aria-label="Loading club requests">
          <TableHeader className="bg-brand-lavender">
            <TableRow>
              <TableHead>Club</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Requested by</TableHead>
              <TableHead>Submitted</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {Array.from({ length: 4 }, (_, row) => (
              <TableRow key={row}>
                {Array.from({ length: 5 }, (_, col) => (
                  <TableCell key={col}>
                    <Skeleton className="h-4 w-24" />
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : requests.length === 0 ? (
        filter === 'pending' ? (
          <div className="flex items-center gap-4 rounded-xl border-2 border-foreground bg-brand-mint p-6 text-ink shadow-hard-lg">
            <CheckIcon className="size-10 shrink-0" aria-hidden="true" />
            <div>
              <div className="text-display text-3xl">All caught up</div>
              <p>No club requests are waiting for review.</p>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-2 rounded-xl border-2 border-dashed border-foreground p-8">
            <div className="text-display text-3xl">No {filter} club requests</div>
            <p className="text-muted-foreground">Nothing has been {filter} yet.</p>
          </div>
        )
      ) : (
        <Table>
          <TableHeader className="bg-brand-lavender">
            <TableRow>
              <TableHead>Club</TableHead>
              <TableHead className="hidden sm:table-cell">Category</TableHead>
              <TableHead className="hidden md:table-cell">Requested by</TableHead>
              <TableHead className="hidden md:table-cell">{showDecision ? 'Decision' : 'Submitted'}</TableHead>
              <TableHead className="text-right">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {requests.map((r) => {
              const overdue = r.status === 'pending' && ageDays(r.created_at) > OVERDUE_DAYS
              return (
                // The whole row opens the review dialog (also from the keyboard),
                // not just the small button.
                <TableRow
                  key={r.id}
                  tabIndex={0}
                  aria-label={`${r.name}, ${r.status}`}
                  onClick={() => openReview(r)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') openReview(r)
                  }}
                  className="cursor-pointer outline-none focus-visible:bg-accent"
                >
                  <TableCell className="whitespace-normal">
                    <div className="font-medium">{r.name}</div>
                    {/* One-line preview so an admin can often decide without opening it. */}
                    <div className="line-clamp-1 max-w-[320px] text-xs text-muted-foreground">{r.description}</div>
                  </TableCell>
                  <TableCell className="hidden sm:table-cell">
                    <CategoryPill category={r.category} />
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    <div>{r.requested_by?.full_name ?? 'Former member'}</div>
                    <div className="text-xs text-muted-foreground">
                      {r.executives.length} {r.executives.length === 1 ? 'executive' : 'executives'}
                    </div>
                  </TableCell>
                  <TableCell className="hidden font-mono text-xs md:table-cell">
                    {showDecision ? (
                      <>
                        <div>
                          {r.status === 'approved' ? 'Approved' : 'Rejected'}
                          {r.reviewed_by ? ` by ${r.reviewed_by.full_name}` : ''}
                        </div>
                        {r.reviewed_at && (
                          <div className="text-muted-foreground" title={formatDate(r.reviewed_at)}>
                            {ago(r.reviewed_at)}
                          </div>
                        )}
                      </>
                    ) : (
                      <span
                        title={formatDate(r.created_at)}
                        className={cn(overdue && 'font-bold text-destructive')}
                      >
                        {ago(r.created_at)}
                        {overdue && ' · overdue'}
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    {/* Review is the main action on a pending row, so it is the filled button. */}
                    <Button
                      size="sm"
                      variant={r.status === 'pending' ? 'default' : 'outline'}
                      onClick={(e) => {
                        e.stopPropagation()
                        openReview(r)
                      }}
                    >
                      {r.status === 'pending' ? 'Review' : 'View'}
                    </Button>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      )}

      <Dialog open={selected !== null} onOpenChange={(open) => !open && close()}>
        <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-xl">
          {selected && mode === 'review' && (
            <>
              <DialogHeader>
                <div className="flex flex-wrap items-center gap-2">
                  <CategoryPill category={selected.category} />
                  <Badge variant={STATUS_BADGE[selected.status].variant}>{STATUS_BADGE[selected.status].label}</Badge>
                </div>
                <DialogTitle>{selected.name}</DialogTitle>
                <DialogDescription>
                  Requested by{' '}
                  {selected.requested_by
                    ? `${selected.requested_by.full_name} (${selected.requested_by.email})`
                    : 'a former member'}{' '}
                  on{' '}
                  {formatDate(selected.created_at)}
                </DialogDescription>
              </DialogHeader>

              {similar.length > 0 && (
                <div
                  role="note"
                  className="flex gap-2 rounded-sm border-2 border-foreground bg-brand-yellow p-3 text-sm text-ink"
                >
                  <TriangleAlertIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  <div>
                    <div className="text-eyebrow mb-0.5">Similar club</div>
                    Looks close to {similar.map((c) => `${c.name} (${c.status})`).join(', ')}. Check it isn’t a duplicate.
                  </div>
                </div>
              )}

              <section className="flex flex-col gap-1">
                <div className="text-eyebrow">Description</div>
                <p className="whitespace-pre-wrap text-sm">{selected.description}</p>
              </section>

              <section className="flex flex-col gap-1">
                <div className="text-eyebrow">Executives ({selected.executives.length})</div>
                <ul className="divide-y-2 divide-foreground rounded-sm border-2 border-foreground text-sm">
                  {selected.executives.map((e) => (
                    <li key={e.user_id} className="flex flex-wrap items-center justify-between gap-1 px-3 py-2">
                      <span>
                        <span className="font-medium">{e.full_name}</span>{' '}
                        <span className="text-muted-foreground">{e.email}</span>
                      </span>
                      {e.title && <Badge variant="default">{e.title}</Badge>}
                    </li>
                  ))}
                </ul>
              </section>

              {selected.status !== 'pending' && (
                <section className="text-sm text-muted-foreground">
                  {selected.status === 'approved' ? 'Approved' : 'Rejected'}
                  {selected.reviewed_by ? ` by ${selected.reviewed_by.full_name}` : ''}
                  {selected.reviewed_at ? ` on ${formatDate(selected.reviewed_at)}` : ''}.
                </section>
              )}

              {selected.status === 'rejected' && selected.rejection_reason && (
                <section className="rounded-sm border-2 border-foreground bg-brand-red/30 p-3 text-sm">
                  <div className="text-eyebrow mb-1">Rejection reason</div>
                  {selected.rejection_reason}
                </section>
              )}

              {selected.status === 'pending' && (
                <DialogFooter>
                  <Button variant="destructive" onClick={() => setMode('reject')}>
                    Reject
                  </Button>
                  <Button onClick={() => setMode('approve')}>
                    Approve <span className="text-base leading-none">↗</span>
                  </Button>
                </DialogFooter>
              )}
            </>
          )}

          {selected && mode === 'approve' && (
            <>
              <DialogHeader>
                <DialogTitle>Approve {selected.name}?</DialogTitle>
                <DialogDescription>
                  The club goes live in the directory, and its executives can start managing its events and map
                  pins right away.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button variant="outline" onClick={() => setMode('review')} disabled={busy}>
                  Back
                </Button>
                <Button onClick={() => void approve()} disabled={busy}>
                  {busy ? 'Approving...' : 'Confirm approval'}
                </Button>
              </DialogFooter>
            </>
          )}

          {selected && mode === 'reject' && (
            <>
              <DialogHeader>
                <DialogTitle>Reject {selected.name}?</DialogTitle>
                <DialogDescription>The requester will see this reason on their requests page.</DialogDescription>
              </DialogHeader>
              <div className="flex flex-col gap-2">
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Common reasons">
                  {CANNED_REASONS.map((text) => (
                    <Button
                      key={text}
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-auto py-1.5 text-left whitespace-normal"
                      onClick={() => {
                        setReason(text)
                        setReasonError(null)
                      }}
                    >
                      {text.split(/ - |\. /)[0]}
                    </Button>
                  ))}
                </div>
                <Textarea
                  value={reason}
                  maxLength={500}
                  rows={4}
                  autoFocus
                  placeholder="Pick a common reason above, or write your own."
                  aria-label="Reason for rejection"
                  aria-invalid={!!reasonError}
                  onChange={(e) => {
                    setReason(e.target.value)
                    setReasonError(null)
                  }}
                  className={reasonError ? 'border-destructive ring-3 ring-destructive/20' : undefined}
                />
                {reasonError && (
                  <p role="alert" className="text-eyebrow text-destructive">
                    {reasonError}
                  </p>
                )}
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setMode('review')} disabled={busy}>
                  Back
                </Button>
                <Button variant="destructive" onClick={() => void reject()} disabled={busy}>
                  {busy ? 'Rejecting...' : 'Reject request'}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
