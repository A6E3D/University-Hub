// Owner: Muhammad Abeed Hassan. One place that loads what the admin page
// needs to show counts: all three club-request lists (pending / approved /
// rejected) plus the events the admin can manage.
//
// Decision: load all three lists once and filter in the browser, instead of
// one request per status filter. The Clubs tab then switches filters instantly,
// and the numbers on the pills, the tab and the stat strip all come from the
// same data, so they can never disagree. Approve/reject moves the request
// between lists locally (`applyDecision`), so no refetch is needed.
import { useCallback, useEffect, useState } from 'react'
import { errorMessage, listClubRequests } from '@/features/clubs/api'
import type { ClubRequest, ClubStatus } from '@/features/clubs/types'
import { listManagedEvents } from '@/features/events/api'
import type { EventDetail } from '@/features/events/types'

export type ClubLists = Record<ClubStatus, ClubRequest[]>

export type AdminOverview = {
  /** null while loading. */
  clubs: ClubLists | null
  /** null while loading, or if events couldn't be loaded (stats then show "–"). */
  events: EventDetail[] | null
  error: string | null
  reload: () => void
  /** Put a just-approved / just-rejected request into its new list. */
  applyDecision: (done: ClubRequest) => void
}

export function useAdminOverview(): AdminOverview {
  const [clubs, setClubs] = useState<ClubLists | null>(null)
  const [events, setEvents] = useState<EventDetail[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let cancelled = false
    Promise.all([listClubRequests('pending'), listClubRequests('approved'), listClubRequests('rejected')])
      .then(([pending, approved, rejected]) => {
        if (cancelled) return
        setClubs({ pending, approved, rejected })
        setError(null)
      })
      .catch((e) => {
        if (!cancelled) setError(errorMessage(e, 'Could not load club requests.'))
      })
    // Events are only for the stat strip and the Events tab; a failure there
    // must not block the club queue, so it is caught separately.
    listManagedEvents()
      .then((rows) => !cancelled && setEvents(rows))
      .catch(() => !cancelled && setEvents(null))
    return () => {
      cancelled = true
    }
  }, [reloadKey])

  const reload = useCallback(() => {
    setClubs(null)
    setError(null)
    setReloadKey((k) => k + 1)
  }, [])

  const applyDecision = useCallback((done: ClubRequest) => {
    setClubs((prev) =>
      prev
        ? {
            pending: prev.pending.filter((r) => r.id !== done.id),
            // Newest decision first, same order the backend uses for decided requests.
            approved: done.status === 'approved' ? [done, ...prev.approved] : prev.approved,
            rejected: done.status === 'rejected' ? [done, ...prev.rejected] : prev.rejected,
          }
        : prev,
    )
  }, [])

  return { clubs, events, error, reload, applyDecision }
}
