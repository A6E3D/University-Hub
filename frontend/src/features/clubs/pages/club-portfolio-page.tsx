// Owner: Muhammad Abeed Hassan since 2026-11-24 (originally Harris Massroor;
// the team agreed the portfolio moved to Abeed).
//
// Club page redesign, step 2. Reached by clicking a club card in the clubs
// directory (/clubs -> /clubs/:id). Decisions and their reasons:
// docs/club-page-decisions.md.
//
// Shape of the page:
// - One page. Students see the club; this club's executives also see
//   Facebook-style edit shortcuts right where things are (camera on the logo,
//   "Edit cover photo", pencil on About us, Edit/Cancel on events, photo
//   controls in the gallery) plus "Edit page", which opens one window with
//   an overview of the logo, cover and About info. There is no separate edit
//   mode to switch on (Abeed's decision after trying it).
// - Each save returns the whole updated page, which simply replaces our state.
// - The page is split into small components in features/clubs/portfolio/ so
//   each part can change without touching the rest.
import axios from 'axios'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { toast } from 'sonner'
import { errorMessage } from '@/features/clubs/api'
import { Page } from '@/components/page'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { AboutSection } from '@/features/clubs/portfolio/about-section'
import { getClubPortfolio, listClubMedia } from '@/features/clubs/portfolio/api'
import { ClubHero } from '@/features/clubs/portfolio/club-hero'
import { ClubLinks } from '@/features/clubs/portfolio/club-links'
import { EditPageDialog, type EditView } from '@/features/clubs/portfolio/edit-page-dialog'
import { EventsSection } from '@/features/clubs/portfolio/events-section'
import { GallerySection } from '@/features/clubs/portfolio/gallery-section'
import { PastEvents } from '@/features/clubs/portfolio/past-events'
import { AddPhotosDialog } from '@/features/clubs/portfolio/photo-dialogs'
import { PhotoViewer } from '@/features/clubs/portfolio/photo-viewer'
import { PHOTO_LIMIT } from '@/features/clubs/portfolio/storage'
import type { ClubMedia, ClubPortfolioWithMembership, PortfolioEvent } from '@/features/clubs/portfolio/types'

type LoadState =
  | { key: string; status: 'success'; club: ClubPortfolioWithMembership }
  | { key: string; status: 'error'; error: unknown }
  | { key: string; status: 'invalid-id' }


function PortfolioLoading() {
  return (
    <div className="flex flex-col gap-6" aria-label="Loading club page">
      <Skeleton className="h-64 w-full rounded-xl" />
      <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
        <Skeleton className="h-48" />
        <Skeleton className="h-48" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }, (_, index) => (
          <Skeleton key={index} className="h-40" />
        ))}
      </div>
    </div>
  )
}

function Problem({ title, message, retry }: { title: string; message: string; retry?: () => void }) {
  return (
    <Page title={title} eyebrow="Clubs · club page">
      <div role="alert" className="flex flex-col items-start gap-4 rounded-xl border-2 border-foreground bg-card p-6 shadow-hard-lg">
        <p className="text-muted-foreground">{message}</p>
        {retry ? (
          <Button onClick={retry}>Try again</Button>
        ) : (
          <Button render={<Link to="/clubs" />}>
            <ArrowLeft aria-hidden="true" />
            Back to clubs
          </Button>
        )}
      </div>
    </Page>
  )
}

export function ClubPortfolioPage() {
  const { id } = useParams<{ id: string }>()
  const [state, setState] = useState<LoadState | null>(null)
  const [retryKey, setRetryKey] = useState(0)
  // Which part of the Edit page window is open (null = closed). One window
  // at a time, so two editors can never save conflicting copies of the page.
  const [editView, setEditView] = useState<EditView | null>(null)
  // The photo viewer, shared by the gallery and the past events. key changes
  // on every opening so the viewer always starts fresh.
  // Live event whose "Add photos" shortcut is open (executives only).
  const [addPhotosFor, setAddPhotosFor] = useState<PortfolioEvent | null>(null)
  const [viewer, setViewer] = useState<{ key: number; photos: ClubMedia[]; index: number; title: string } | null>(null)
  const openPhotos = (photos: ClubMedia[], index: number, title: string) =>
    setViewer({ key: Date.now(), photos, index, title })
  // Keyed by id + retry so a late response for a previous club (fast
  // navigation between clubs) is ignored instead of flashing the wrong page.
  const requestKey = `${id ?? ''}:${retryKey}`

  useEffect(() => {
    let active = true
    const clubId = Number(id)
    if (!/^\d+$/.test(id ?? '') || !Number.isSafeInteger(clubId) || clubId <= 0) {
      // Deferred so the state update doesn't happen synchronously in the effect.
      Promise.resolve().then(() => active && setState({ key: requestKey, status: 'invalid-id' }))
      return () => {
        active = false
      }
    }
    getClubPortfolio(clubId)
      .then((club) => active && setState({ key: requestKey, status: 'success', club }))
      .catch((error: unknown) => active && setState({ key: requestKey, status: 'error', error }))
    return () => {
      active = false
    }
  }, [id, requestKey])

  if (!state || state.key !== requestKey) {
    return (
      <div className="mx-auto w-full max-w-[1440px] px-4 py-7 sm:px-6">
        <PortfolioLoading />
      </div>
    )
  }
  if (state.status === 'invalid-id') {
    return <Problem title="Invalid club ID." message="Club IDs are positive whole numbers. Check the link and try again." />
  }
  if (state.status === 'error') {
    if (axios.isAxiosError(state.error) && state.error.response?.status === 404) {
      return (
        <Problem
          title="Club not found."
          message={`Club ${id} doesn't exist, or it isn't available to your account yet.`}
        />
      )
    }
    return (
      <Problem
        title="Couldn't load this club."
        message="Check your connection and try again."
        retry={() => setRetryKey((k) => k + 1)}
      />
    )
  }

  const club = state.club
  const replaceClub = (next: ClubPortfolioWithMembership) =>
    setState({ key: requestKey, status: 'success', club: next })
  /** Re-fetches the page quietly (no loading skeleton), e.g. after gallery
   * changes, so counts and event pictures stay in step. */
  const reload = async () => {
    try {
      replaceClub(await getClubPortfolio(club.id))
    } catch {
      // The change itself succeeded; a failed refresh just leaves the old view.
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-8 px-4 py-7 sm:px-6">
      <Link to="/clubs" className="inline-flex items-center gap-1.5 self-start font-mono text-xs uppercase hover:underline">
        <ArrowLeft aria-hidden="true" className="size-4" />
        All clubs
      </Link>

      {club.status !== 'approved' && (
        // Only the requester and admins can open a club that isn't approved.
        <div role="status" className="rounded-lg border-2 border-foreground bg-brand-yellow px-4 py-3 font-mono text-xs uppercase text-ink">
          {club.status === 'pending'
            ? 'This club request is pending admin approval.'
            : 'This club request was not approved.'}
        </div>
      )}

      <div className="flex flex-col gap-4">
        <ClubHero club={club} onFollowChange={(result) => replaceClub({ ...club, ...result })} onEdit={setEditView} />
        <ClubLinks club={club} onEdit={() => setEditView('about')} />
      </div>

      <AboutSection club={club} onEdit={() => setEditView('about')} />

      <EventsSection
        clubId={club.id}
        events={club.upcoming_events}
        canEdit={club.can_edit}
        onAddPhotos={(event) =>
          // Full gallery: say why instead of opening a window that can't take anything.
          club.photo_count >= PHOTO_LIMIT
            ? toast.error(`The gallery is full (${PHOTO_LIMIT} photos). Delete one first.`)
            : setAddPhotosFor(event)
        }
        onCancelled={(eventId) =>
          replaceClub({
            ...club,
            upcoming_events: club.upcoming_events.map((event) =>
              event.id === eventId ? { ...event, status: 'cancelled' } : event,
            ),
          })
        }
      />

      <PastEvents
        events={club.past_events}
        onOpenPhotos={async (event) => {
          // Only that event's photos, so swiping stays within the event.
          try {
            const photos = await listClubMedia(club.id, event.id)
            if (photos.length) openPhotos(photos, 0, `Photos from ${event.title}`)
          } catch (error) {
            toast.error(errorMessage(error, 'Could not load the photos.'))
          }
        }}
      />
      <GallerySection club={club} onChanged={reload} onOpenPhotos={openPhotos} />

      {viewer && (
        <PhotoViewer
          key={viewer.key}
          club={club}
          photos={viewer.photos}
          startIndex={viewer.index}
          title={viewer.title}
          onClose={() => setViewer(null)}
          onChanged={reload}
        />
      )}

      {addPhotosFor && club.can_edit && (
        <AddPhotosDialog
          clubId={club.id}
          events={[...club.upcoming_events, ...club.past_events]}
          remaining={PHOTO_LIMIT - club.photo_count}
          defaultEventId={addPhotosFor.id}
          onClose={() => setAddPhotosFor(null)}
          onDone={reload}
        />
      )}

      {/* Mounted only while open, so each opening starts from the saved values. */}
      {editView && club.can_edit && (
        <EditPageDialog club={club} startView={editView} onClose={() => setEditView(null)} onSaved={replaceClub} />
      )}
    </div>
  )
}
