// Owner: Muhammad Abeed Hassan. The logo / cover photo editor, shown inside
// the Edit page window. Upload from your computer is the main way; pasting a
// link stays as a fallback (e.g. an image already online).
import { useEffect, useMemo, useRef, useState } from 'react'
import { Crop, ImageUp, Link2, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { FieldFooter } from '@/components/form-parts'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { errorMessage, fieldErrors } from '@/features/clubs/api'
import { updateClubPage } from '@/features/clubs/portfolio/api'
import { ClubCover, ClubLogo } from '@/features/clubs/portfolio/cover'
import { COVER_ASPECT } from '@/features/clubs/portfolio/crop-shapes'
import { ImageCropper } from '@/features/clubs/portfolio/image-cropper'
import { ACCEPTED_IMAGE_TYPES, checkImageFile, removeClubImage, uploadClubImage } from '@/features/clubs/portfolio/storage'
import type { ClubPageUpdate, ClubPortfolioWithMembership } from '@/features/clubs/portfolio/types'

/** Starting colour for the wheel when the club has none yet. Only a default
 * for the picker control; never stored unless the executive saves it. */
const DEFAULT_PICKER_COLOUR = '#c9ccff'

export function ImageForm({
  kind,
  club,
  onDirtyChange,
  onSaved,
  onCancel,
}: {
  kind: 'cover' | 'logo'
  club: ClubPortfolioWithMembership
  onDirtyChange: (dirty: boolean) => void
  onSaved: (club: ClubPortfolioWithMembership) => void
  onCancel: () => void
}) {
  const isCover = kind === 'cover'
  const savedUrl = isCover ? club.cover_url : club.logo_url
  const fileInput = useRef<HTMLInputElement>(null)

  // What the executive picked. Only one of file / link / removed is active at
  // a time, so "what will be saved" is never ambiguous.
  const [file, setFile] = useState<File | null>(null)
  const [showLink, setShowLink] = useState(false)
  const [link, setLink] = useState('')
  const [removed, setRemoved] = useState(false)
  const [colour, setColour] = useState(club.cover_color)
  const [error, setError] = useState<string>()
  const [saving, setSaving] = useState(false)
  // Cropping (Abeed, 2026-11-26). `original` = the full photo before any
  // crop (the upload, or the saved photo), so "Crop" always starts from the
  // whole picture instead of cropping a crop. `cropping` = the crop editor is
  // open; `first` = it opened by itself right after picking a file.
  const [original, setOriginal] = useState<File | string | null>(null)
  const [cropping, setCropping] = useState<{ source: File | string; first: boolean } | null>(null)

  const dirty = file !== null || link.trim() !== '' || removed || (isCover && colour !== club.cover_color)
  useEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange])

  // A local preview of the chosen file (shown before anything is uploaded).
  // The object URL is released when it's replaced or the form closes, so big
  // photos don't pile up in memory.
  const previewUrl = useMemo(() => (file ? URL.createObjectURL(file) : null), [file])
  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl)
  }, [previewUrl])

  const draftUrl = removed ? null : file ? previewUrl : link.trim() || savedUrl
  const draft = isCover
    ? { ...club, cover_url: draftUrl, cover_color: colour }
    : { ...club, logo_url: draftUrl }

  const pickFile = (picked: File | undefined) => {
    if (!picked) return
    const problem = checkImageFile(picked)
    if (problem) {
      setError(problem)
      return
    }
    setFile(picked)
    setOriginal(picked)
    setLink('')
    setRemoved(false)
    setError(undefined)
    // Open the crop editor straight away: the moment you pick a photo is
    // when you want to frame it.
    setCropping({ source: picked, first: true })
  }

  const save = async () => {
    setSaving(true)
    setError(undefined)
    try {
      // Upload only on Save, not when the file is picked: cancelling then
      // leaves nothing behind in storage.
      let url: string | null | undefined
      if (file) url = await uploadClubImage(club.id, kind, file)
      else if (link.trim()) url = link.trim()
      else if (removed) url = null

      const body: ClubPageUpdate = {}
      if (url !== undefined) body[isCover ? 'cover_url' : 'logo_url'] = url
      if (isCover && colour !== club.cover_color) body.cover_color = colour

      const updated = await updateClubPage(club.id, body)
      // The old file is only deleted once the page no longer points at it.
      if (url !== undefined && savedUrl && savedUrl !== url) void removeClubImage(savedUrl)
      onSaved(updated)
      toast.success(isCover ? 'Cover photo updated.' : 'Logo updated.')
    } catch (err) {
      const byField = fieldErrors(err)
      setError(
        byField.cover_url ??
          byField.logo_url ??
          byField.cover_color ??
          (err instanceof Error && !('isAxiosError' in err) ? err.message : errorMessage(err, 'Could not save. Please try again.')),
      )
    } finally {
      setSaving(false)
    }
  }

  if (cropping)
    return (
      <ImageCropper
        source={cropping.source}
        aspect={isCover ? COVER_ASPECT : 1}
        round={!isCover}
        maxWidth={isCover ? 2000 : 800}
        // Right after picking a file, closing the editor keeps the photo
        // as it is, so the label says exactly that.
        cancelLabel={cropping.first ? 'Use as is' : 'Cancel'}
        onCancel={() => setCropping(null)}
        onApply={(cropped) => {
          // The crop is a new file: it's what gets uploaded on Save.
          setOriginal((o) => o ?? cropping.source)
          setFile(cropped)
          setLink('')
          setRemoved(false)
          setCropping(null)
        }}
      />
    )
  // What "Crop" works on: the full original, else a pasted link, else the
  // photo that's already saved.
  const cropSource = original ?? (link.trim() || savedUrl)

  return (
    <div className="flex flex-col gap-5">
      {isCover ? (
        <ClubCover club={draft} className="h-40 rounded-lg border-2 border-foreground" />
      ) : (
        <ClubLogo club={draft} className="size-36 self-center text-6xl" />
      )}

      <div className="flex flex-wrap gap-2">
        <input
          ref={fileInput}
          type="file"
          accept={ACCEPTED_IMAGE_TYPES}
          className="hidden"
          onChange={(e) => {
            pickFile(e.target.files?.[0])
            // Reset so picking the same file again still fires onChange.
            e.target.value = ''
          }}
        />
        <Button variant="secondary" onClick={() => fileInput.current?.click()} disabled={saving}>
          <ImageUp aria-hidden="true" />
          Upload photo
        </Button>
        <Button variant="outline" onClick={() => setShowLink((v) => !v)} disabled={saving} aria-expanded={showLink}>
          <Link2 aria-hidden="true" />
          Use a link
        </Button>
        {cropSource && !removed && (
          <Button variant="outline" onClick={() => setCropping({ source: cropSource, first: false })} disabled={saving}>
            <Crop aria-hidden="true" />
            Crop
          </Button>
        )}
        {(savedUrl || file || link) && !removed && (
          <Button
            variant="outline"
            onClick={() => {
              setFile(null)
              setOriginal(null)
              setLink('')
              setRemoved(savedUrl !== null)
            }}
            disabled={saving}
          >
            <Trash2 aria-hidden="true" />
            Remove
          </Button>
        )}
      </div>
      <p className="-mt-3 text-xs text-muted-foreground">
        JPG, PNG, WebP or GIF, up to 5 MB.{' '}
        Use Crop to frame it.
      </p>

      {showLink && (
        <div className="flex flex-col gap-2">
          <Label htmlFor={`${kind}-link`}>Image link</Label>
          <Input
            id={`${kind}-link`}
            type="url"
            inputMode="url"
            placeholder="https://…"
            value={link}
            onChange={(e) => {
              setLink(e.target.value)
              setFile(null)
              setOriginal(null)
              setRemoved(false)
              setError(undefined)
            }}
          />
        </div>
      )}

      {isCover && (
        <div className="flex flex-col gap-2">
          <Label htmlFor="cover-colour">Cover colour · used when there's no photo</Label>
          <div className="flex flex-wrap items-center gap-3">
            {/* The browser's own colour wheel: gives a #rrggbb hex value and
                needs no npm package (team rule). */}
            <input
              id="cover-colour"
              type="color"
              value={colour ?? DEFAULT_PICKER_COLOUR}
              onChange={(e) => setColour(e.target.value)}
              className="h-10 w-16 cursor-pointer rounded-sm border-2 border-foreground bg-card"
            />
            <span className="font-mono text-xs uppercase">{colour ?? 'Category colour'}</span>
            {colour && (
              <Button size="sm" variant="ghost" onClick={() => setColour(null)}>
                Use category colour
              </Button>
            )}
          </div>
        </div>
      )}

      <FieldFooter id={`${kind}-error`} error={error} />

      <div className="flex justify-end gap-2 border-t-2 border-foreground pt-4">
        <Button variant="outline" onClick={onCancel} disabled={saving}>
          Cancel
        </Button>
        <Button onClick={save} disabled={saving || !dirty}>
          {saving ? (file ? 'Uploading…' : 'Saving…') : 'Save'}
        </Button>
      </div>
    </div>
  )
}
