// Owner: Muhammad Abeed Hassan. Photo viewer, Tinder / Instagram-story style
// (Abeed, 2026-11-25): one tall card where the photo fills everything, the
// heart and save buttons float on the photo, and the caption sits on a dark
// fade at the bottom - instead of a photo with a separate details panel.
//
// Decisions (docs/club-page-decisions.md, "Photo viewer"):
// - Captions only show here, never on the grid, so the grid stays a clean
//   wall of photos. A photo without a caption simply shows no text block.
// - Heart turns red when liked, save turns yellow when saved (Abeed). Both
//   update instantly (optimistic) and then take the server's real state, so
//   the like count is always right even if others liked it at the same time;
//   on an error they flip back.
// - Move between photos like a story: tap the left / right side of the
//   photo, swipe on phones, the arrow keys, or the arrow buttons on desktop.
//   The bars at the top show where you are. Double-tap / double-click the
//   photo to like it, with a heart burst, as on Instagram.
// - Executives get the same "⋯" menu as on the grid: Edit caption, Delete.
// - Liking launches a heart that flies up off the button (FlyingHeart).
// - Where the buttons sit relative to the caption is one setting
//   (ACTIONS_LAYOUT below) because Abeed is still choosing.
import { useCallback, useEffect, useRef, useState } from 'react'
import { format, formatDistanceToNowStrict, parseISO } from 'date-fns'
import { Bookmark, CalendarDays, ChevronLeft, ChevronRight, Heart, Pencil, Trash2, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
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
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { errorMessage } from '@/features/clubs/api'
import { deleteClubMedia, setPhotoReaction } from '@/features/clubs/portfolio/api'
import { CardMenu } from '@/features/clubs/portfolio/card-menu'
import { ClubLogo } from '@/features/clubs/portfolio/cover'
import { PhotoDetailsDialog } from '@/features/clubs/portfolio/photo-dialogs'
import { removeClubImage } from '@/features/clubs/portfolio/storage'
import type { ClubMedia, ClubPortfolioWithMembership } from '@/features/clubs/portfolio/types'
import { cn } from '@/lib/utils'

/** Where the heart / save buttons sit relative to the caption. Abeed is
 * still deciding, so it's one switch:
 * - 'beside': caption on the left, buttons stacked on the right edge at the
 *   same height (Instagram story's reply row).
 * - 'above': buttons in a row on top of the caption (Tinder's button bar). */
const ACTIONS_LAYOUT: 'beside' | 'above' = 'beside'

/** How far (px) a finger must move sideways to count as a swipe, not a tap. */
const SWIPE_PX = 50
/** How long the double-tap heart burst stays on screen. */
const BURST_MS = 700
/** A second tap within this window is a double-tap (like), not two taps. */
const DOUBLE_TAP_MS = 260

// Floating round buttons: dark glass so they read on any photo.
const floating =
  'flex size-12 items-center justify-center rounded-full bg-ink/55 text-cream backdrop-blur-md transition-transform hover:scale-110 active:scale-95 focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none'
const arrowButton =
  'absolute top-1/2 z-20 hidden size-10 -translate-y-1/2 items-center justify-center rounded-full bg-cream/90 text-ink shadow-hard-sm hover:bg-brand-yellow disabled:hidden md:flex'

export function PhotoViewer({
  club,
  photos: initialPhotos,
  startIndex,
  title,
  onClose,
  onChanged,
}: {
  /** The club page passes its club. The profile page leaves it out: there,
   * each photo carries its own club (photo.club), since liked / saved photos
   * come from many clubs. */
  club?: ClubPortfolioWithMembership
  photos: ClubMedia[]
  startIndex: number
  /** What's being browsed, e.g. "Gallery" or an event's name (screen readers). */
  title: string
  onClose: () => void
  /** Reload the page after an edit/delete, so the grid and counts match. */
  onChanged: () => Promise<void>
}) {
  // Local copy: likes, saves, caption edits and deletes update it in place
  // without closing the viewer.
  const [photos, setPhotos] = useState(initialPhotos)
  const [index, setIndex] = useState(Math.min(startIndex, initialPhotos.length - 1))
  const [busy, setBusy] = useState<'like' | 'save' | null>(null)
  const [burst, setBurst] = useState(0) // changes -> replays the heart burst
  // Hearts currently flying up from the like button (ids only; each removes
  // itself when its animation ends).
  const [flying, setFlying] = useState<number[]>([])
  const [editing, setEditing] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const pointerStart = useRef<{ x: number; y: number } | null>(null)
  // A single tap waits DOUBLE_TAP_MS before moving, so a double-tap can
  // cancel it and like instead (otherwise a double-tap would skip 2 photos).
  const pendingTap = useRef<number | null>(null)
  const pointerIsMouse = useRef(true)
  useEffect(() => () => {
    if (pendingTap.current) window.clearTimeout(pendingTap.current)
  }, [])

  const photo = photos[index]
  const events = club ? [...club.upcoming_events, ...club.past_events] : []
  // Whose photo this is: its own club (profile page) or the page's club.
  const owner = photo?.club ?? club
  const event = photo?.event ?? (photo ? events.find((e) => e.id === photo.event_id) : undefined)
  // Edit / delete only on the club's own page, for its executives. The
  // profile never offers them (it's for browsing what you liked and saved).
  const canEdit = Boolean(club?.can_edit) && !photo?.club
  const hasPrev = index > 0
  const hasNext = index < photos.length - 1

  const go = useCallback(
    (step: number) => setIndex((i) => Math.max(0, Math.min(photos.length - 1, i + step))),
    [photos.length],
  )

  // Arrow keys move between photos (Esc already closes the dialog). Ignored
  // while a caption is being edited, so typing doesn't flip photos.
  useEffect(() => {
    if (editing || confirmDelete) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') go(-1)
      if (e.key === 'ArrowRight') go(1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go, editing, confirmDelete])

  // Hide the burst again after it has played.
  useEffect(() => {
    if (!burst) return
    const t = window.setTimeout(() => setBurst(0), BURST_MS)
    return () => window.clearTimeout(t)
  }, [burst])

  if (!photo || !owner) return null

  const replace = (next: ClubMedia) => setPhotos((list) => list.map((p) => (p.id === next.id ? next : p)))

  const react = async (kind: 'like' | 'save', on: boolean) => {
    if (busy) return
    // Only liking launches hearts; unliking is quiet.
    if (kind === 'like' && on) setFlying((list) => [...list, Date.now()])
    const before = photo
    // Optimistic: the heart / bookmark changes colour on tap, no waiting.
    replace(
      kind === 'like'
        ? { ...photo, liked_by_me: on, like_count: Math.max(0, photo.like_count + (on ? 1 : -1)) }
        : { ...photo, saved_by_me: on },
    )
    setBusy(kind)
    try {
      const result = await setPhotoReaction(owner.id, photo.id, kind, on)
      // Then the server's real numbers (someone else may have liked too).
      replace({ ...before, like_count: result.like_count, liked_by_me: result.liked_by_me, saved_by_me: result.saved_by_me })
      if (kind === 'save') toast.success(on ? 'Saved.' : 'Removed from saved.')
    } catch (error) {
      replace(before)
      toast.error(errorMessage(error, 'Could not update. Please try again.'))
    } finally {
      setBusy(null)
    }
  }

  const remove = async () => {
    setDeleting(true)
    try {
      await deleteClubMedia(owner.id, photo.id)
      void removeClubImage(photo.url)
      const rest = photos.filter((p) => p.id !== photo.id)
      setConfirmDelete(false)
      toast.success('Photo deleted.')
      void onChanged()
      if (rest.length === 0) return onClose()
      setPhotos(rest)
      setIndex((i) => Math.min(i, rest.length - 1))
    } catch (error) {
      toast.error(errorMessage(error, 'Could not delete the photo.'))
    } finally {
      setDeleting(false)
    }
  }

  const likeAndBurst = () => {
    setBurst(Date.now())
    if (!photo.liked_by_me) void react('like', true)
  }

  /** Tap (not swipe) on the photo: left third = back, rest = forward, like a
   * story. Swipes go by direction. */
  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = pointerStart.current
    pointerStart.current = null
    // The club logo in the header is an <img> inside a link: ignore it here, or
    // tapping it would also flip to the next photo.
    if (!start || !(e.target instanceof HTMLImageElement) || e.target.closest('a')) return
    const dx = e.clientX - start.x
    if (Math.abs(dx) > SWIPE_PX) return go(dx < 0 ? 1 : -1)
    // Taps only on touch screens: with a mouse, clicking the photo shouldn't
    // flip it (desktop has the arrow buttons), and double-click likes.
    if (Math.abs(dx) < 8 && Math.abs(e.clientY - start.y) < 8 && e.pointerType !== 'mouse') {
      if (pendingTap.current) {
        window.clearTimeout(pendingTap.current)
        pendingTap.current = null
        likeAndBurst()
        return
      }
      const rect = e.currentTarget.getBoundingClientRect()
      const step = e.clientX - rect.left < rect.width / 3 ? -1 : 1
      pendingTap.current = window.setTimeout(() => {
        pendingTap.current = null
        go(step)
      }, DOUBLE_TAP_MS)
    }
  }

  const posted = parseISO(photo.created_at)

  const actions = (
    <div className={cn('flex gap-3', ACTIONS_LAYOUT === 'beside' ? 'flex-col' : 'flex-row')}>
      {/* relative wrapper: the flying hearts start from the button's centre. */}
      <span className="relative">
        {flying.map((id) => (
          <FlyingHeart key={id} onDone={() => setFlying((list) => list.filter((x) => x !== id))} />
        ))}
      <button
        type="button"
        aria-label={photo.liked_by_me ? 'Unlike' : 'Like'}
        aria-pressed={photo.liked_by_me}
        disabled={busy !== null}
        onClick={() => react('like', !photo.liked_by_me)}
        className={floating}
      >
        {/* Red when liked (Abeed). */}
        <Heart
          aria-hidden="true"
          className={cn('size-6 transition-colors', photo.liked_by_me && 'fill-brand-red text-brand-red')}
        />
      </button>
      </span>
      <button
        type="button"
        aria-label={photo.saved_by_me ? 'Remove from saved' : 'Save'}
        aria-pressed={photo.saved_by_me}
        disabled={busy !== null}
        onClick={() => react('save', !photo.saved_by_me)}
        className={floating}
      >
        {/* Yellow when saved (Abeed). */}
        <Bookmark
          aria-hidden="true"
          className={cn('size-6 transition-colors', photo.saved_by_me && 'fill-brand-yellow text-brand-yellow')}
        />
      </button>
    </div>
  )

  const info = (
    <div className="flex min-w-0 flex-1 flex-col gap-1.5 text-cream">
      {/* Like count first, bold, like Instagram. */}
      <span className="text-sm font-semibold">
        {photo.like_count} {photo.like_count === 1 ? 'like' : 'likes'}
      </span>
      {photo.caption && (
        // Tinder-style: the text sits on the photo. Long captions scroll
        // inside a capped height instead of covering the whole picture.
        <p className="max-h-32 overflow-y-auto text-base leading-snug whitespace-pre-line [text-shadow:0_1px_3px_rgb(0_0_0/0.6)]">
          {photo.caption}
        </p>
      )}
      {event && (
        <span className="inline-flex items-center gap-1.5 text-sm text-cream/85">
          <CalendarDays aria-hidden="true" className="size-4" />
          {event.title} · {format(parseISO(event.start_time), 'MMM d, yyyy')}
        </span>
      )}
    </div>
  )

  return (
    <>
      <Dialog open onOpenChange={(open) => !open && onClose()}>
        <DialogContent
          showCloseButton={false}
          // A tall portrait card (phone-story proportions), centred.
          className="h-[min(88dvh,860px)] w-[min(520px,calc(100%-1.5rem))] gap-0 overflow-hidden rounded-2xl border-2 border-foreground bg-ink p-0 sm:max-w-none"
        >
          <DialogTitle className="sr-only">{title}</DialogTitle>
          <DialogDescription className="sr-only">
            Photo {index + 1} of {photos.length}. Use the arrow keys to move between photos.
          </DialogDescription>

          <div
            className="relative size-full touch-pan-y select-none"
            onPointerDown={(e) => {
              pointerStart.current = { x: e.clientX, y: e.clientY }
              pointerIsMouse.current = e.pointerType === 'mouse'
            }}
            onPointerUp={onPointerUp}
            // Mouse double-click likes; touch double-taps are handled in onPointerUp.
            onDoubleClick={(e) => e.target instanceof HTMLImageElement && !e.target.closest('a') && pointerIsMouse.current && likeAndBurst()}
          >
            {/* Photo fills the card (object-cover), like Tinder. */}
            <img
              key={photo.id}
              src={photo.url}
              alt={photo.caption ?? `Photo from ${owner.name}`}
              draggable={false}
              className="absolute inset-0 size-full object-cover animate-in fade-in-0 duration-200"
            />

            {/* Top: story bars + who posted it. Fades into the photo so the
                white text stays readable on light pictures. */}
            <div className="absolute inset-x-0 top-0 z-10 flex flex-col gap-3 bg-gradient-to-b from-ink/75 to-transparent px-3 pt-3 pb-10">
              {photos.length > 1 && (
                <div className="flex gap-1" aria-hidden="true">
                  {photos.map((p, i) => (
                    <span key={p.id} className={cn('h-1 flex-1 rounded-full', i <= index ? 'bg-cream' : 'bg-cream/35')} />
                  ))}
                </div>
              )}
              <div className="flex items-center gap-2.5 text-cream">
                {/* Logo + name lead to the club's page (Abeed, 2026-11-26), like
                    tapping a name on an Instagram story. onClose first, so the
                    viewer is gone when the page opens; on the club's own page
                    this just closes the viewer. */}
                <Link
                  to={`/clubs/${owner.id}`}
                  onClick={onClose}
                  aria-label={`${owner.name}: open club page`}
                  className="flex min-w-0 items-center gap-2.5 rounded-md hover:underline focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
                >
                  <ClubLogo club={owner} className="size-9 border-2 text-sm" />
                  <span className="min-w-0 truncate text-sm font-semibold">{owner.name}</span>
                </Link>
                {/* Relative like Instagram ("5w ago"), exact date on hover. */}
                <time dateTime={photo.created_at} title={format(posted, 'PPP')} className="shrink-0 text-xs text-cream/70">
                  {formatDistanceToNowStrict(posted)}
                </time>
                <span className="ml-auto flex items-center gap-1">
                  {canEdit && (
                    <CardMenu
                      label="Photo options"
                      className="bg-transparent"
                      actions={[
                        { label: 'Edit caption', icon: Pencil, onSelect: () => setEditing(true) },
                        { label: 'Delete photo', icon: Trash2, onSelect: () => setConfirmDelete(true), destructive: true },
                      ]}
                    />
                  )}
                  <button
                    type="button"
                    aria-label="Close"
                    onClick={onClose}
                    className="flex size-9 items-center justify-center rounded-md hover:bg-cream/15"
                  >
                    <X aria-hidden="true" className="size-6" />
                  </button>
                </span>
              </div>
            </div>

            {/* Desktop arrows (phones tap or swipe). Hidden at either end. */}
            <button type="button" aria-label="Previous photo" className={cn(arrowButton, 'left-3')} onClick={() => go(-1)} disabled={!hasPrev}>
              <ChevronLeft aria-hidden="true" />
            </button>
            <button type="button" aria-label="Next photo" className={cn(arrowButton, 'right-3')} onClick={() => go(1)} disabled={!hasNext}>
              <ChevronRight aria-hidden="true" />
            </button>

            {/* Double-tap heart burst. Keyed so a second double-tap replays it. */}
            {burst > 0 && (
              <Heart
                key={burst}
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-1/2 z-20 size-28 -translate-x-1/2 -translate-y-1/2 fill-brand-red text-brand-red drop-shadow-lg animate-in zoom-in-50 fade-in-0 duration-300"
              />
            )}

            {/* Bottom: caption on a dark fade, with the floating buttons. */}
            <div className="absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-ink/90 via-ink/55 to-transparent px-4 pt-20 pb-5">
              {ACTIONS_LAYOUT === 'beside' ? (
                <div className="flex items-end gap-4">
                  {info}
                  {actions}
                </div>
              ) : (
                <div className="flex flex-col gap-4">
                  {actions}
                  {info}
                </div>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {editing && (
        <PhotoDetailsDialog
          clubId={owner.id}
          photo={photo}
          events={events}
          onClose={() => setEditing(false)}
          onDone={async (updated) => {
            // Keep this viewer's like/save state; take caption and event from the server.
            replace({ ...photo, caption: updated.caption, event_id: updated.event_id })
            await onChanged()
          }}
        />
      )}

      <AlertDialog open={confirmDelete} onOpenChange={(open) => !open && !deleting && setConfirmDelete(false)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this photo?</AlertDialogTitle>
            <AlertDialogDescription>It's removed from the gallery, its event, and anyone's saved photos. This can't be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Keep photo</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={remove} disabled={deleting}>
              {deleting ? 'Deleting…' : 'Delete photo'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

/** A red heart that floats up from the like button, drifts sideways, grows a
 * little and fades out - like hearts on an Instagram live (Abeed,
 * 2026-11-25).
 *
 * Decision: uses the browser's Web Animations API (element.animate) instead
 * of a CSS @keyframes rule, so nothing is added to the shared index.css and
 * no animation package is needed (team rule: no new dependencies). Each
 * heart gets a random drift and tilt so repeated likes don't look identical.
 * Skipped entirely for people who turn on "reduce motion". */
function FlyingHeart({ onDone }: { onDone: () => void }) {
  const ref = useRef<SVGSVGElement>(null)
  // Read the latest onDone without restarting the animation if it changes.
  const done = useRef(onDone)
  useEffect(() => {
    done.current = onDone
  })

  useEffect(() => {
    const el = ref.current
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      done.current()
      return
    }
    const drift = (Math.random() - 0.5) * 70 // px left/right
    const tilt = (Math.random() - 0.5) * 40 // degrees
    const animation = el.animate(
      [
        { transform: 'translate(-50%, -50%) scale(0.6) rotate(0deg)', opacity: 1 },
        { transform: `translate(calc(-50% + ${drift * 0.4}px), -140%) scale(1.25) rotate(${tilt / 2}deg)`, opacity: 1, offset: 0.35 },
        { transform: `translate(calc(-50% + ${drift}px), -420%) scale(0.9) rotate(${tilt}deg)`, opacity: 0 },
      ],
      { duration: 1000, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)' },
    )
    animation.onfinish = () => done.current()
    return () => animation.cancel()
  }, [])

  return (
    <Heart
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none absolute top-1/2 left-1/2 z-30 size-8 fill-brand-red text-brand-red drop-shadow-md"
    />
  )
}
