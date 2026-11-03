// Owner: Muhammad Abeed Hassan (A3).
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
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
import {
  approveClubRequest,
  errorMessage,
  httpStatus,
  listClubRequests,
  rejectClubRequest,
} from '@/features/clubs/api'
import { STATUS_BADGE } from '@/features/clubs/status'
import type { ClubRequest, ClubStatus } from '@/features/clubs/types'

type Mode = 'review' | 'approve' | 'reject'

const FILTERS: { value: ClubStatus; label: string }[] = [
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
]

const formatDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { dateStyle: 'medium' })

export function ClubsTab() {
  const navigate = useNavigate()
  const [filter, setFilter] = useState<ClubStatus>('pending')
  const [requests, setRequests] = useState<ClubRequest[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState<ClubRequest | null>(null)
  const [mode, setMode] = useState<Mode>('review')
  const [reason, setReason] = useState('')
  const [reasonError, setReasonError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let cancelled = false
    listClubRequests(filter)
      .then((rows) => {
        if (cancelled) return
        setRequests(rows)
        setError(null)
      })
      .catch((e) => {
        if (!cancelled) setError(errorMessage(e, 'Could not load club requests.'))
      })
    return () => {
      cancelled = true
    }
  }, [filter, reloadKey])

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
    if (httpStatus(e) === 409 || httpStatus(e) === 404) {
      setSelected(null)
      setRequests(null)
      setReloadKey((k) => k + 1)
    }
  }

  const approve = async () => {
    if (!selected) return
    setBusy(true)
    try {
      const done = await approveClubRequest(selected.id)
      setRequests((rows) => rows?.filter((r) => r.id !== done.id) ?? null)
      setSelected(null)
      toast.success(`${done.name} approved`, {
        description: 'Make an executive a club admin so they can manage events.',
        action: {
          label: 'Open users',
          onClick: () => navigate(`/admin?tab=users&q=${encodeURIComponent(done.requested_by.email)}`),
        },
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
      setRequests((rows) => rows?.filter((r) => r.id !== done.id) ?? null)
      setSelected(null)
      toast.success(`${done.name} rejected`)
    } catch (e) {
      handleConflict(e)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <ToggleGroup
        aria-label="Filter requests by status"
        value={[filter]}
        onValueChange={(value: string[]) => {
          const next = value[value.length - 1] as ClubStatus | undefined
          if (next && next !== filter) {
            setRequests(null)
            setError(null)
            setFilter(next)
          }
        }}
      >
        {FILTERS.map((f) => (
          <ToggleGroupItem key={f.value} value={f.value} variant="outline" size="sm">
            {f.label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>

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
        <div className="flex flex-col gap-2" aria-busy="true">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </div>
      ) : requests.length === 0 ? (
        <div className="flex flex-col gap-2 rounded-xl border-2 border-dashed border-foreground p-8">
          <div className="text-display text-3xl">No {filter} club requests</div>
          <p className="text-muted-foreground">
            {filter === 'pending' ? 'You’re all caught up.' : `Nothing has been ${filter} yet.`}
          </p>
        </div>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Club</TableHead>
              <TableHead className="hidden sm:table-cell">Category</TableHead>
              <TableHead className="hidden md:table-cell">Requested by</TableHead>
              <TableHead className="hidden md:table-cell">Submitted</TableHead>
              <TableHead className="text-right">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {requests.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="font-medium">{r.name}</TableCell>
                <TableCell className="hidden sm:table-cell">
                  <Badge variant="lavender">{r.category}</Badge>
                </TableCell>
                <TableCell className="hidden md:table-cell">{r.requested_by.full_name}</TableCell>
                <TableCell className="hidden font-mono text-xs md:table-cell">{formatDate(r.created_at)}</TableCell>
                <TableCell className="text-right">
                  <Button size="sm" variant="outline" onClick={() => openReview(r)}>
                    {r.status === 'pending' ? 'Review' : 'View'}
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <Dialog open={selected !== null} onOpenChange={(open) => !open && close()}>
        <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-xl">
          {selected && mode === 'review' && (
            <>
              <DialogHeader>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="lavender">{selected.category}</Badge>
                  <Badge variant={STATUS_BADGE[selected.status].variant}>{STATUS_BADGE[selected.status].label}</Badge>
                </div>
                <DialogTitle>{selected.name}</DialogTitle>
                <DialogDescription>
                  Requested by {selected.requested_by.full_name} ({selected.requested_by.email}) on{' '}
                  {formatDate(selected.created_at)}
                </DialogDescription>
              </DialogHeader>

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
                  The club goes live in the directory and its executives are added to it. To let an executive
                  manage events, make them a club admin from the Users tab afterwards.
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
                <Textarea
                  value={reason}
                  maxLength={500}
                  rows={4}
                  autoFocus
                  placeholder="e.g. A club with this purpose already exists — consider joining it."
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
