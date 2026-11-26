// Owner: Muhammad Abeed Hassan. Executive windows for the gallery: add photos
// (upload several at once) and edit one photo's caption / event.
import { useEffect, useMemo, useRef, useState } from 'react'
import { ImagePlus, X } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { errorMessage } from '@/features/clubs/api'
import { addClubMedia, updateClubMedia } from '@/features/clubs/portfolio/api'
import { DiscardDialog } from '@/features/clubs/portfolio/discard-dialog'
import { ACCEPTED_IMAGE_TYPES, checkImageFile, uploadClubImage } from '@/features/clubs/portfolio/storage'
import type { ClubMedia, PortfolioEvent } from '@/features/clubs/portfolio/types'
import { useUnsavedWarning } from '@/features/clubs/portfolio/use-unsaved-warning'

/** Same as the backend's caption limit (club_media.caption, max 300). */
const CAPTION_MAX = 300

// A plain <select> styled like our inputs: a short, flat list where the
// native control is the most accessible choice on phones.
const selectClass =
  'h-10 w-full rounded-sm border-2 border-foreground bg-card px-3 text-sm focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none'

/** "Which event is this from?" - optional. Every photo is still in the one
 * gallery; the tag only links it to an event (plan decision). */
function EventSelect({
  id,
  events,
  value,
  onChange,
}: {
  id: string
  events: PortfolioEvent[]
  value: number | null
  onChange: (value: number | null) => void
}) {
  return (
    <select
      id={id}
      className={selectClass}
      value={value ?? ''}
      onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}
    >
      <option value="">Not from a specific event</option>
      {events.map((event) => (
        <option key={event.id} value={event.id}>
          {event.title}
        </option>
      ))}
    </select>
  )
}

type Picked = { key: string; file: File; caption: string }

export function AddPhotosDialog({
  clubId,
  events,
  remaining,
  defaultEventId = null,
  onClose,
  onDone,
}: {
  clubId: number
  /** This club's events, for the optional event tag. */
  events: PortfolioEvent[]
  /** Photos left before the 30-per-club cap. */
  remaining: number
  /** Pre-picks "From an event?" - used by the live-event "Add photos"
   * shortcut, so photos taken during the event are tagged to it. */
  defaultEventId?: number | null
  onClose: () => void
  onDone: () => Promise<void>
}) {
  const input = useRef<HTMLInputElement>(null)
  const [picked, setPicked] = useState<Picked[]>([])
  const [eventId, setEventId] = useState<number | null>(defaultEventId)
  const [progress, setProgress] = useState<string | null>(null)
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const busy = progress !== null
  useUnsavedWarning(picked.length > 0)

  // Thumbnails before upload. URLs are released when the list changes or
  // the window closes.
  const previews = useMemo(() => new Map(picked.map((p) => [p.key, URL.createObjectURL(p.file)])), [picked])
  useEffect(() => () => previews.forEach((url) => URL.revokeObjectURL(url)), [previews])

  const addFiles = (files: FileList | null) => {
    if (!files) return
    const next: Picked[] = []
    for (const file of Array.from(files)) {
      const problem = checkImageFile(file)
      if (problem) toast.error(problem)
      else next.push({ key: crypto.randomUUID(), file, caption: '' })
    }
    setPicked((prev) => {
      const all = [...prev, ...next]
      // The backend refuses past 30 photos; stop here with a clear reason
      // instead of failing halfway through the uploads.
      if (all.length > remaining) toast.error(`Only ${remaining} more photo${remaining === 1 ? '' : 's'} fit (30 per club).`)
      return all.slice(0, remaining)
    })
  }

  const upload = async () => {
    let added = 0
    const failed: string[] = []
    // One at a time: simple progress ("2 of 5") and the gallery order matches
    // the order the photos were picked in.
    for (const [index, item] of picked.entries()) {
      setProgress(`Uploading ${index + 1} of ${picked.length}…`)
      try {
        const url = await uploadClubImage(clubId, 'gallery', item.file)
        await addClubMedia(clubId, { url, caption: item.caption.trim() || null, event_id: eventId })
        added += 1
      } catch (error) {
        failed.push(`${item.file.name}: ${error instanceof Error && !('isAxiosError' in error) ? error.message : errorMessage(error, 'failed')}`)
      }
    }
    setProgress('Refreshing…')
    await onDone()
    setProgress(null)
    if (added) toast.success(`${added} photo${added === 1 ? '' : 's'} added.`)
    failed.forEach((message) => toast.error(message))
    if (failed.length === 0) onClose()
    else setPicked((prev) => prev.filter((p) => failed.some((f) => f.startsWith(`${p.file.name}:`))))
  }

  const close = () => (picked.length > 0 && !busy ? setConfirmDiscard(true) : !busy && onClose())

  return (
    <>
      <Dialog open onOpenChange={(open) => !open && close()}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="text-display text-3xl">Add photos</DialogTitle>
            <DialogDescription>
              JPG, PNG, WebP or GIF, up to 5 MB each. {remaining} of 30 spots left. Captions are optional.
            </DialogDescription>
          </DialogHeader>

          <input
            ref={input}
            type="file"
            multiple
            accept={ACCEPTED_IMAGE_TYPES}
            className="hidden"
            onChange={(e) => {
              addFiles(e.target.files)
              e.target.value = ''
            }}
          />

          {picked.length === 0 ? (
            <button
              type="button"
              onClick={() => input.current?.click()}
              className="flex h-40 flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-foreground bg-muted font-medium hover:bg-brand-yellow hover:text-ink"
            >
              <ImagePlus aria-hidden="true" className="size-8" />
              Choose photos from your computer
            </button>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2">
              {picked.map((item) => (
                <li key={item.key} className="flex gap-3 rounded-lg border-2 border-foreground p-2">
                  <img src={previews.get(item.key)} alt="" className="size-20 shrink-0 rounded-sm object-cover" />
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs text-muted-foreground">{item.file.name}</span>
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        aria-label={`Remove ${item.file.name}`}
                        disabled={busy}
                        onClick={() => setPicked((prev) => prev.filter((p) => p.key !== item.key))}
                      >
                        <X aria-hidden="true" />
                      </Button>
                    </div>
                    <Input
                      aria-label={`Caption for ${item.file.name}`}
                      placeholder="Caption (optional)"
                      maxLength={CAPTION_MAX}
                      value={item.caption}
                      disabled={busy}
                      onChange={(e) =>
                        setPicked((prev) => prev.map((p) => (p.key === item.key ? { ...p, caption: e.target.value } : p)))
                      }
                    />
                  </div>
                </li>
              ))}
              {picked.length < remaining && (
                <li>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => input.current?.click()}
                    className="flex h-full min-h-24 w-full items-center justify-center gap-2 rounded-lg border-2 border-dashed border-foreground text-sm font-medium hover:bg-brand-yellow hover:text-ink"
                  >
                    <ImagePlus aria-hidden="true" className="size-5" />
                    Add more
                  </button>
                </li>
              )}
            </ul>
          )}

          <div className="flex flex-col gap-2">
            <Label htmlFor="photos-event">From an event?</Label>
            <EventSelect id="photos-event" events={events} value={eventId} onChange={setEventId} />
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={close} disabled={busy}>
              Cancel
            </Button>
            <Button onClick={upload} disabled={busy || picked.length === 0}>
              {progress ?? `Add ${picked.length || ''} photo${picked.length === 1 ? '' : 's'}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <DiscardDialog open={confirmDiscard} onKeepEditing={() => setConfirmDiscard(false)} onDiscard={onClose} />
    </>
  )
}

/** Edit one photo's caption and event tag. The image itself can't be swapped:
 * replacing a photo is delete + add, so future likes stay with the right image. */
export function PhotoDetailsDialog({
  clubId,
  photo,
  events,
  onClose,
  onDone,
}: {
  clubId: number
  photo: ClubMedia
  events: PortfolioEvent[]
  onClose: () => void
  /** Gets the updated photo, so an open viewer can show the new caption. */
  onDone: (updated: ClubMedia) => Promise<void>
}) {
  const [caption, setCaption] = useState(photo.caption ?? '')
  const [eventId, setEventId] = useState(photo.event_id)
  const [saving, setSaving] = useState(false)
  const dirty = caption !== (photo.caption ?? '') || eventId !== photo.event_id

  const save = async () => {
    setSaving(true)
    try {
      const updated = await updateClubMedia(clubId, photo.id, { caption: caption.trim() || null, event_id: eventId })
      await onDone(updated)
      toast.success('Photo updated.')
      onClose()
    } catch (error) {
      toast.error(errorMessage(error, 'Could not save. Please try again.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !saving && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-display text-3xl">Edit photo</DialogTitle>
          <DialogDescription className="sr-only">Change this photo's caption and event.</DialogDescription>
        </DialogHeader>
        <img src={photo.url} alt={photo.caption ?? 'Club photo'} className="max-h-64 w-full rounded-lg border-2 border-foreground object-contain" />
        <div className="flex flex-col gap-2">
          <Label htmlFor="photo-caption">Caption</Label>
          <Input
            id="photo-caption"
            value={caption}
            maxLength={CAPTION_MAX}
            placeholder="Caption (optional)"
            onChange={(e) => setCaption(e.target.value)}
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="photo-event">From an event?</Label>
          <EventSelect id="photo-event" events={events} value={eventId} onChange={setEventId} />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={save} disabled={saving || !dirty}>
            {saving ? 'Saving…' : 'Save'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
