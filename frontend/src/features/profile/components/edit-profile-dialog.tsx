// Owner: Muhammad Abeed Hassan. "Edit profile" window - same pattern as the
// club page's "Edit page" (Facebook's "Edit profile"): an overview of the
// profile picture, cover and details, each with Edit, which switches THIS
// window to that editor. The page's shortcuts (camera on the picture, "Edit
// cover photo") open it straight on the matching editor.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, Crop, ImageUp, Link2, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { FieldFooter } from '@/components/form-parts'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { errorMessage, fieldErrors } from '@/features/clubs/api'
import { DiscardDialog } from '@/features/clubs/portfolio/discard-dialog'
import { COVER_ASPECT } from '@/features/clubs/portfolio/crop-shapes'
import { ImageCropper } from '@/features/clubs/portfolio/image-cropper'
import { ACCEPTED_IMAGE_TYPES, checkImageFile, removeClubImage, uploadUserImage } from '@/features/clubs/portfolio/storage'
import { useUnsavedWarning } from '@/features/clubs/portfolio/use-unsaved-warning'
import { updateAccountDetails, updateProfilePage } from '@/features/profile/api'
import { YEAR_OPTIONS, yearLabel } from '@/features/profile/format'
import { initials } from '@/features/clubs/category'
import { cn } from '@/lib/utils'
import type { UserProfile, YearOfStudy } from '@/types/user'

export type ProfileView = 'overview' | 'avatar' | 'cover' | 'details'

const TITLES: Record<ProfileView, string> = {
  overview: 'Edit profile',
  avatar: 'Profile picture',
  cover: 'Cover photo',
  details: 'Your details',
}

// Same limits as the backend: users.full_name / program 100.
const NAME_MAX = 100
const PROGRAM_MAX = 100

export function EditProfileDialog({
  profile,
  startView,
  onClose,
  onSaved,
}: {
  profile: UserProfile
  startView: ProfileView
  onClose: () => void
  /** Reload the profile everywhere (top bar picture, this page). */
  onSaved: () => Promise<void>
}) {
  const [view, setView] = useState<ProfileView>(startView)
  const [dirty, setDirty] = useState(false)
  const [pending, setPending] = useState<(() => void) | null>(null)
  useUnsavedWarning(dirty)
  const onDirtyChange = useCallback((next: boolean) => setDirty(next), [])

  const guard = (action: () => void) => (dirty ? setPending(() => action) : action())
  const leaveEditor = () => {
    setDirty(false)
    // From a page shortcut: close. From the overview: back to it.
    if (startView === 'overview') setView('overview')
    else onClose()
  }
  const saved = async () => {
    await onSaved()
    leaveEditor()
  }
  const formProps = { profile, onDirtyChange, onSaved: saved, onCancel: () => guard(leaveEditor) }

  return (
    <>
      <Dialog open onOpenChange={(open) => !open && guard(onClose)}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
          <DialogHeader className="flex-row items-center gap-2">
            {view !== 'overview' && startView === 'overview' && (
              <Button variant="ghost" size="icon-sm" aria-label="Back to Edit profile" onClick={() => guard(leaveEditor)}>
                <ArrowLeft aria-hidden="true" />
              </Button>
            )}
            <DialogTitle className="text-display text-3xl">{TITLES[view]}</DialogTitle>
            <DialogDescription className="sr-only">Edit your profile.</DialogDescription>
          </DialogHeader>

          {view === 'overview' && <Overview profile={profile} onOpen={setView} />}
          {(view === 'avatar' || view === 'cover') && <ProfileImageForm key={view} kind={view} {...formProps} />}
          {view === 'details' && <DetailsForm key="details" {...formProps} />}
        </DialogContent>
      </Dialog>
      <DiscardDialog
        open={pending !== null}
        onKeepEditing={() => setPending(null)}
        onDiscard={() => {
          const action = pending
          setPending(null)
          setDirty(false)
          action?.()
        }}
      />
    </>
  )
}

function Overview({ profile, onOpen }: { profile: UserProfile; onOpen: (view: ProfileView) => void }) {
  const heading = 'text-display text-2xl'
  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h3 className={heading}>Profile picture</h3>
          <Button variant="link" onClick={() => onOpen('avatar')}>
            Edit
          </Button>
        </div>
        <Avatar url={profile.avatar_url} name={profile.full_name} className="size-32 self-center text-5xl" />
      </section>
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h3 className={heading}>Cover photo</h3>
          <Button variant="link" onClick={() => onOpen('cover')}>
            Edit
          </Button>
        </div>
        <Cover url={profile.cover_url} className="h-36 rounded-lg border-2 border-foreground" />
      </section>
      <section className="flex flex-col gap-3">
        <h3 className={heading}>Details</h3>
        <p className="text-sm text-muted-foreground">
          {[profile.full_name, profile.program, yearLabel(profile.year_of_study)].filter(Boolean).join(' · ')}
        </p>
        <Button variant="secondary" className="w-full" onClick={() => onOpen('details')}>
          Edit your details
        </Button>
      </section>
    </div>
  )
}

function Avatar({ url, name, className }: { url: string | null; name: string; className?: string }) {
  return (
    <div
      className={cn(
        'flex shrink-0 items-center justify-center overflow-hidden rounded-full border-[3px] border-foreground font-display text-ink',
        !url && 'bg-brand-yellow',
        className,
      )}
    >
      {url ? <img src={url} alt="" className="size-full object-cover" /> : <span aria-hidden="true">{initials(name)}</span>}
    </div>
  )
}

function Cover({ url, className }: { url: string | null; className?: string }) {
  return (
    <div className={cn('relative overflow-hidden bg-brand-lavender', className)}>
      {url && <img src={url} alt="" className="absolute inset-0 size-full object-cover" />}
    </div>
  )
}

type FormProps = {
  profile: UserProfile
  onDirtyChange: (dirty: boolean) => void
  onSaved: () => Promise<void>
  onCancel: () => void
}

/** Picture / cover editor: upload from your computer (main way) or paste a
 * link (fallback). Same flow as the club logo editor: nothing is uploaded
 * until Save, so cancelling leaves no stray files. */
function ProfileImageForm({ kind, profile, onDirtyChange, onSaved, onCancel }: FormProps & { kind: 'avatar' | 'cover' }) {
  const field = kind === 'avatar' ? 'avatar_url' : 'cover_url'
  const savedUrl = profile[field]
  const fileInput = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [showLink, setShowLink] = useState(false)
  const [link, setLink] = useState('')
  const [removed, setRemoved] = useState(false)
  const [error, setError] = useState<string>()
  const [saving, setSaving] = useState(false)
  // Cropping (Abeed, 2026-11-26). `original` = the full photo before any
  // crop (the upload, or the saved photo), so "Crop" always starts from the
  // whole picture instead of cropping a crop. `cropping` = the crop editor is
  // open; `first` = it opened by itself right after picking a file.
  const [original, setOriginal] = useState<File | string | null>(null)
  const [cropping, setCropping] = useState<{ source: File | string; first: boolean } | null>(null)

  const dirty = file !== null || link.trim() !== '' || removed
  useEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange])
  const previewUrl = useMemo(() => (file ? URL.createObjectURL(file) : null), [file])
  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl)
  }, [previewUrl])
  const draft = removed ? null : (previewUrl ?? (link.trim() || savedUrl))

  const pick = (picked: File | undefined) => {
    if (!picked) return
    const problem = checkImageFile(picked)
    if (problem) return setError(problem)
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
      const url = file ? await uploadUserImage(profile.id, kind, file) : link.trim() || null
      await updateProfilePage({ [field]: url })
      // Old file removed only after the profile stops pointing at it.
      if (savedUrl && savedUrl !== url) void removeClubImage(savedUrl)
      toast.success(kind === 'avatar' ? 'Profile picture updated.' : 'Cover photo updated.')
      await onSaved()
    } catch (err) {
      const byField = fieldErrors(err)
      setError(byField[field] ?? (err instanceof Error && !('isAxiosError' in err) ? err.message : errorMessage(err, 'Could not save.')))
    } finally {
      setSaving(false)
    }
  }

  if (cropping)
    return (
      <ImageCropper
        source={cropping.source}
        aspect={kind === 'avatar' ? 1 : COVER_ASPECT}
        round={kind === 'avatar'}
        maxWidth={kind === 'avatar' ? 800 : 2000}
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
      {kind === 'avatar' ? (
        <Avatar url={draft} name={profile.full_name} className="size-36 self-center text-6xl" />
      ) : (
        <Cover url={draft} className="h-40 rounded-lg border-2 border-foreground" />
      )}
      <div className="flex flex-wrap gap-2">
        <input
          ref={fileInput}
          type="file"
          accept={ACCEPTED_IMAGE_TYPES}
          className="hidden"
          onChange={(e) => {
            pick(e.target.files?.[0])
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
            disabled={saving}
            onClick={() => {
              setFile(null)
              setOriginal(null)
              setLink('')
              setRemoved(savedUrl !== null)
            }}
          >
            <Trash2 aria-hidden="true" />
            Remove
          </Button>
        )}
      </div>
      <p className="-mt-3 text-xs text-muted-foreground">
        JPG, PNG, WebP or GIF, up to 5 MB. Use Crop to frame it.
      </p>
      {showLink && (
        <div className="flex flex-col gap-2">
          <Label htmlFor={`${kind}-link`}>Image link</Label>
          <Input
            id={`${kind}-link`}
            type="url"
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

/** Name, major and year, saved through the existing PATCH /users/me (the
 * onboarding wizard's endpoint), so there's one place to edit them. */
function DetailsForm({ profile, onDirtyChange, onSaved, onCancel }: FormProps) {
  const [initial] = useState(() => ({
    full_name: profile.full_name,
    program: profile.program ?? '',
    year_of_study: profile.year_of_study,
  }))
  const [values, setValues] = useState(initial)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const dirty = JSON.stringify(values) !== JSON.stringify(initial)
  useEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange])
  // The backend only keeps a year for students (wizard rule), so the picker
  // only shows for them.
  const isStudent = profile.campus_role === 'student'

  const set = <K extends keyof typeof values>(key: K, value: (typeof values)[K]) => {
    setValues((prev) => ({ ...prev, [key]: value }))
    setErrors((prev) => {
      const next = { ...prev }
      delete next[key]
      return next
    })
  }

  const save = async () => {
    if (!values.full_name.trim()) return setErrors({ full_name: 'Your name is required' })
    setSaving(true)
    setErrors({})
    try {
      await updateAccountDetails(profile, {
        full_name: values.full_name.trim(),
        program: values.program.trim() || null,
        year_of_study: values.year_of_study,
      })
      toast.success('Profile saved.')
      await onSaved()
    } catch (error) {
      const byField = fieldErrors(error)
      if (Object.keys(byField).length) setErrors(byField)
      else toast.error(errorMessage(error, 'Could not save. Please try again.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="profile-name">Name</Label>
        <Input
          id="profile-name"
          value={values.full_name}
          maxLength={NAME_MAX}
          onChange={(e) => set('full_name', e.target.value)}
          aria-invalid={!!errors.full_name}
          aria-describedby="profile-name-error"
        />
        <FieldFooter id="profile-name-error" error={errors.full_name} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="profile-program">Major / program</Label>
          <Input
            id="profile-program"
            value={values.program}
            maxLength={PROGRAM_MAX}
            placeholder="e.g. Computer Science"
            onChange={(e) => set('program', e.target.value)}
            aria-invalid={!!errors.program}
            aria-describedby="profile-program-error"
          />
          <FieldFooter id="profile-program-error" error={errors.program} />
        </div>
        {isStudent && (
          <div className="flex flex-col gap-2">
            <Label htmlFor="profile-year">Year of study</Label>
            {/* Native select: short fixed list, most accessible on phones. */}
            <select
              id="profile-year"
              className="h-10 w-full rounded-sm border-2 border-foreground bg-card px-3 text-sm focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
              value={values.year_of_study ?? ''}
              onChange={(e) => set('year_of_study', (e.target.value || null) as YearOfStudy | null)}
            >
              <option value="">Not set</option>
              {YEAR_OPTIONS.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>
      <div className="flex justify-end gap-2 border-t-2 border-foreground pt-4">
        <Button variant="outline" onClick={onCancel} disabled={saving}>
          Cancel
        </Button>
        <Button onClick={save} disabled={saving || !dirty}>
          {saving ? 'Saving…' : 'Save'}
        </Button>
      </div>
    </div>
  )
}
