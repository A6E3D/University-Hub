// Owner: Muhammad Abeed Hassan. Club gallery: one row of 4 large photos
// (Abeed, 2026-11-25: "4 pictures in a row, the rest with View all"), close
// together like an Instagram grid. "View all" expands in place, and clicking
// a photo opens the Instagram-style viewer. Executives can add photos, and edit a
// caption / delete through the "⋯" menu on each photo.
//
// Captions are NOT shown on the grid - only in the viewer, like Instagram
// (Abeed's decision): the grid stays a clean wall of pictures.
import { useState } from 'react'
import { ChevronDown, ChevronUp, ImagePlus, Pencil, Trash2 } from 'lucide-react'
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
import { Button } from '@/components/ui/button'
import { errorMessage } from '@/features/clubs/api'
import { CardMenu } from '@/features/clubs/portfolio/card-menu'
import { deleteClubMedia, listClubMedia } from '@/features/clubs/portfolio/api'
import { AddPhotosDialog, PhotoDetailsDialog } from '@/features/clubs/portfolio/photo-dialogs'
import { PHOTO_LIMIT, removeClubImage } from '@/features/clubs/portfolio/storage'
import type { ClubMedia, ClubPortfolioWithMembership } from '@/features/clubs/portfolio/types'


export function GallerySection({
  club,
  onChanged,
  onOpenPhotos,
}: {
  club: ClubPortfolioWithMembership
  /** Reloads the page data after a change, so counts, the preview strip and
   * the event card pictures all stay in step with the gallery. */
  onChanged: () => Promise<void>
  /** Opens the photo viewer on `photos`, starting at `index`. */
  onOpenPhotos: (photos: ClubMedia[], index: number, title: string) => void
}) {
  // null = collapsed (show the 4-photo preview row from the page data).
  const [all, setAll] = useState<ClubMedia[] | null>(null)
  const [loadingAll, setLoadingAll] = useState(false)
  const [adding, setAdding] = useState(false)
  const [editingPhoto, setEditingPhoto] = useState<ClubMedia | null>(null)
  const [deleting, setDeleting] = useState<ClubMedia | null>(null)
  const [deleteBusy, setDeleteBusy] = useState(false)

  const events = [...club.upcoming_events, ...club.past_events]
  const photos = all ?? club.gallery_preview
  const remaining = PHOTO_LIMIT - club.photo_count

  const loadAll = async () => {
    setLoadingAll(true)
    try {
      setAll(await listClubMedia(club.id))
    } catch (error) {
      toast.error(errorMessage(error, 'Could not load the photos.'))
    } finally {
      setLoadingAll(false)
    }
  }

  /** The viewer always gets the WHOLE gallery (so you can swipe through every
   * photo), even when only the preview strip is on screen. */
  const openPhoto = async (photoId: number) => {
    try {
      const list = all ?? (await listClubMedia(club.id))
      onOpenPhotos(list, Math.max(0, list.findIndex((p) => p.id === photoId)), `${club.name} gallery`)
    } catch (error) {
      toast.error(errorMessage(error, 'Could not open the photo.'))
    }
  }

  /** After any change: refresh the page, and the full list if it's open. */
  const refresh = async () => {
    await onChanged()
    if (all !== null) setAll(await listClubMedia(club.id).catch(() => all))
  }

  const confirmDelete = async () => {
    if (!deleting) return
    setDeleteBusy(true)
    try {
      await deleteClubMedia(club.id, deleting.id)
      // File removed only after the record is gone, so the page never points
      // at a missing image.
      void removeClubImage(deleting.url)
      await refresh()
      toast.success('Photo deleted.')
      setDeleting(null)
    } catch (error) {
      toast.error(errorMessage(error, 'Could not delete the photo.'))
    } finally {
      setDeleteBusy(false)
    }
  }

  // Students don't see an empty gallery; executives do, so they can fill it.
  if (club.photo_count === 0 && !club.can_edit) return null

  return (
    <section aria-labelledby="gallery-heading" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="gallery-heading" className="text-display text-3xl">
          Gallery
        </h2>
        <div className="flex items-center gap-3">
          <span className="font-mono text-xs uppercase text-muted-foreground">
            {club.photo_count} {club.photo_count === 1 ? 'photo' : 'photos'}
          </span>
          {club.can_edit && (
            <Button size="sm" variant="secondary" onClick={() => setAdding(true)} disabled={remaining <= 0}>
              <ImagePlus aria-hidden="true" />
              {remaining <= 0 ? 'Gallery full (30)' : 'Add photos'}
            </Button>
          )}
        </div>
      </div>

      {club.photo_count === 0 ? (
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="flex h-32 items-center justify-center gap-2 rounded-xl border-2 border-dashed border-foreground font-medium hover:bg-brand-yellow hover:text-ink"
        >
          <ImagePlus aria-hidden="true" className="size-5" />
          Add your first photos
        </button>
      ) : (
        // Tight gaps so the photos read as one grid, not separate cards, and
        // equal squares (like Instagram) so the 4-per-row rhythm stays even
        // when "View all" adds more rows. Squares fill the full page width,
        // so each photo is large.
        <ul className="grid grid-cols-2 gap-1 md:grid-cols-4">
          {photos.map((photo) => (
            // Hover pop (Abeed, 2026-11-25): the hovered photo grows and
            // lifts above its neighbours (z-10 + shadow). The <li> itself
            // scales (not the img inside it) so it can overlap the others;
            // the button inside keeps the rounded clipping. Tailwind v4's
            // hover: only applies on devices with a real mouse, so phones
            // never get stuck enlarged after a tap.
            <li
              key={photo.id}
              className="relative aspect-square rounded-sm transition-[transform,box-shadow] duration-200 ease-out hover:z-10 hover:scale-110 hover:shadow-hard-lg motion-reduce:transition-none motion-reduce:hover:scale-100"
            >
              {/* The whole photo is the button; the ⋯ menu sits above it as a
                  sibling, because a button inside a button isn't valid HTML. */}
              <button
                type="button"
                onClick={() => void openPhoto(photo.id)}
                aria-label={photo.caption ? `Open photo: ${photo.caption}` : 'Open photo'}
                className="block size-full overflow-hidden rounded-sm bg-muted focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
              >
                <img src={photo.url} alt="" loading="lazy" className="size-full object-cover" />
              </button>
              {club.can_edit && (
                // Always visible (not hover-only) so it works on phones too.
                <CardMenu
                  label={photo.caption ? `Options for photo: ${photo.caption}` : 'Photo options'}
                  className="absolute top-2 right-2"
                  actions={[
                    { label: 'Edit caption', icon: Pencil, onSelect: () => setEditingPhoto(photo) },
                    { label: 'Delete photo', icon: Trash2, onSelect: () => setDeleting(photo), destructive: true },
                  ]}
                />
              )}
            </li>
          ))}
        </ul>
      )}

      {club.photo_count > club.gallery_preview.length && (
        <Button
          variant="outline"
          size="sm"
          className="self-center"
          disabled={loadingAll}
          aria-expanded={all !== null}
          onClick={() => (all ? setAll(null) : void loadAll())}
        >
          {all ? <ChevronUp aria-hidden="true" /> : <ChevronDown aria-hidden="true" />}
          {loadingAll ? 'Loading…' : all ? 'Show fewer' : `View all ${club.photo_count} photos`}
        </Button>
      )}

      {adding && (
        <AddPhotosDialog
          clubId={club.id}
          events={events}
          remaining={remaining}
          onClose={() => setAdding(false)}
          onDone={refresh}
        />
      )}
      {editingPhoto && (
        <PhotoDetailsDialog
          clubId={club.id}
          photo={editingPhoto}
          events={events}
          onClose={() => setEditingPhoto(null)}
          onDone={() => refresh()}
        />
      )}

      <AlertDialog open={deleting !== null} onOpenChange={(open) => !open && !deleteBusy && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this photo?</AlertDialogTitle>
            <AlertDialogDescription>It's removed from the gallery and its event for everyone. This can't be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteBusy}>Keep photo</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={confirmDelete} disabled={deleteBusy}>
              {deleteBusy ? 'Deleting…' : 'Delete photo'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  )
}
