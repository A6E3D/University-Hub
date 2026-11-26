// Owner: Muhammad Abeed Hassan. Club gallery: a row of 4 large photos, close
// together, with arrows / swipe for the next 4 and "View all" for the whole
// grid (Abeed, 2026-11-26; shared PhotoRow). Clicking a photo opens the
// Tinder-style viewer on the whole gallery. Executives can add photos, and edit a
// caption / delete through the "⋯" menu on each photo.
//
// Captions are NOT shown on the grid - only in the viewer, like Instagram
// (Abeed's decision): the grid stays a clean wall of pictures.
import { useEffect, useState } from 'react'
import { ImagePlus, Pencil, Trash2 } from 'lucide-react'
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
import { PhotoRow } from '@/features/clubs/portfolio/photo-row'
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
  // The whole gallery, so the row can page through every photo. The page
  // data only carries the first 4 (gallery_preview); the rest load here
  // (max 30 per club). Re-fetched whenever the page data changes (a photo
  // added, deleted or re-captioned), so it never goes stale.
  const [all, setAll] = useState<ClubMedia[] | null>(null)
  const [adding, setAdding] = useState(false)
  const [editingPhoto, setEditingPhoto] = useState<ClubMedia | null>(null)
  const [deleting, setDeleting] = useState<ClubMedia | null>(null)
  const [deleteBusy, setDeleteBusy] = useState(false)

  useEffect(() => {
    if (club.photo_count <= club.gallery_preview.length) return
    let active = true
    listClubMedia(club.id)
      .then((list) => active && setAll(list))
      // Not fatal: the row just shows the first 4 until the next reload.
      .catch(() => undefined)
    return () => {
      active = false
    }
  }, [club.id, club.photo_count, club.gallery_preview])

  const events = [...club.upcoming_events, ...club.past_events]
  // Use the full list only while it matches the page (after a delete the old
  // list would still show the deleted photo for a moment).
  const photos = all && all.length === club.photo_count ? all : club.gallery_preview
  const remaining = PHOTO_LIMIT - club.photo_count

  /** After any change: reload the page; the effect above refreshes the list. */
  const refresh = onChanged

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
          {/* No "N photos" count here: "View all N photos" under the row
              already says it (Abeed, 2026-11-26). */}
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
        // 4 at a time with arrows / swipe, "View all" for the grid (shared
        // PhotoRow, same as the profile's liked and saved photos).
        <PhotoRow
          photos={photos}
          label={`${club.name} gallery`}
          onOpen={(index) => onOpenPhotos(photos, index, `${club.name} gallery`)}
          describe={(photo) => (photo.caption ? `Open photo: ${photo.caption}` : 'Open photo')}
          overlay={
            club.can_edit
              ? (photo) => (
                  // Always visible (not hover-only) so it works on phones too.
                  <CardMenu
                    label={photo.caption ? `Options for photo: ${photo.caption}` : 'Photo options'}
                    className="absolute top-2 right-2"
                    actions={[
                      { label: 'Edit caption', icon: Pencil, onSelect: () => setEditingPhoto(photo) },
                      { label: 'Delete photo', icon: Trash2, onSelect: () => setDeleting(photo), destructive: true },
                    ]}
                  />
                )
              : undefined
          }
        />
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
