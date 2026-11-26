// Owner: Muhammad Abeed Hassan. "About info" editor shown inside the Edit page
// window: the short card blurb, About us, links and the contact email.
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { FieldFooter } from '@/components/form-parts'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { errorMessage, fieldErrors } from '@/features/clubs/api'
import { updateClubPage } from '@/features/clubs/portfolio/api'
import type { ClubPageUpdate, ClubPortfolioWithMembership } from '@/features/clubs/portfolio/types'

// Same limits as the backend (api_types/club_portfolio.py), so the counter
// stops people before the API would refuse.
const DESCRIPTION_MAX = 200
const ABOUT_MAX = 2000

type Values = {
  description: string
  about: string
  instagram_url: string
  facebook_url: string
  contact_email: string
  contact_email_public: boolean
}

const fromClub = (club: ClubPortfolioWithMembership): Values => ({
  description: club.description,
  about: club.about ?? '',
  instagram_url: club.instagram_url ?? '',
  facebook_url: club.facebook_url ?? '',
  contact_email: club.contact_email ?? '',
  contact_email_public: club.contact_email_public,
})

export function AboutForm({
  club,
  onDirtyChange,
  onSaved,
  onCancel,
}: {
  club: ClubPortfolioWithMembership
  onDirtyChange: (dirty: boolean) => void
  onSaved: (club: ClubPortfolioWithMembership) => void
  onCancel: () => void
}) {
  const [initial] = useState(() => fromClub(club))
  const [values, setValues] = useState(initial)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  const dirty = JSON.stringify(values) !== JSON.stringify(initial)
  useEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange])

  const set = <K extends keyof Values>(key: K, value: Values[K]) => {
    setValues((prev) => ({ ...prev, [key]: value }))
    // Typing in a field clears that field's error (and only that one).
    setErrors((prev) => {
      const next = { ...prev }
      delete next[key]
      return next
    })
  }

  const save = async () => {
    // Only send what changed (the PATCH is partial), so saving can't
    // overwrite a field another executive changed in the meantime.
    const body: ClubPageUpdate = {}
    for (const key of Object.keys(values) as (keyof Values)[]) {
      if (values[key] === initial[key]) continue
      const value = values[key]
      // "" means "clear" - sent as null, the API's clear signal.
      ;(body as Record<string, unknown>)[key] = typeof value === 'string' ? value.trim() || null : value
    }
    setSaving(true)
    setErrors({})
    try {
      onSaved(await updateClubPage(club.id, body))
      toast.success('About info saved.')
    } catch (error) {
      // 422 errors are keyed by the backend field names, which are the same
      // names used here, so each message lands under its own input.
      const byField = fieldErrors(error)
      if (Object.keys(byField).length > 0) setErrors(byField)
      else toast.error(errorMessage(error, 'Could not save. Please try again.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Said up front so nobody posts a personal address by accident. */}
      <p className="text-sm text-muted-foreground">Everything here is public and appears on your club page.</p>

      <div className="flex flex-col gap-2">
        <Label htmlFor="club-description">Short description · shown on directory cards</Label>
        <Input
          id="club-description"
          value={values.description}
          maxLength={DESCRIPTION_MAX}
          onChange={(e) => set('description', e.target.value)}
          aria-invalid={!!errors.description}
          aria-describedby="club-description-error"
        />
        <FieldFooter id="club-description-error" error={errors.description} length={values.description.length} max={DESCRIPTION_MAX} />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="club-about">About us</Label>
        <Textarea
          id="club-about"
          rows={6}
          value={values.about}
          maxLength={ABOUT_MAX}
          onChange={(e) => set('about', e.target.value)}
          placeholder="What your club does, when you meet, who should join…"
          aria-invalid={!!errors.about}
          aria-describedby="club-about-error"
        />
        <FieldFooter id="club-about-error" error={errors.about} length={values.about.length} max={ABOUT_MAX} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="club-instagram">Instagram</Label>
          {/* "@handle" or a full link both work; the API tidies either into a
              proper link. */}
          <Input
            id="club-instagram"
            value={values.instagram_url}
            onChange={(e) => set('instagram_url', e.target.value)}
            placeholder="@yourclub"
            aria-invalid={!!errors.instagram_url}
            aria-describedby="club-instagram-error"
          />
          <FieldFooter id="club-instagram-error" error={errors.instagram_url} />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="club-facebook">Facebook</Label>
          <Input
            id="club-facebook"
            value={values.facebook_url}
            onChange={(e) => set('facebook_url', e.target.value)}
            placeholder="facebook.com/yourclub"
            aria-invalid={!!errors.facebook_url}
            aria-describedby="club-facebook-error"
          />
          <FieldFooter id="club-facebook-error" error={errors.facebook_url} />
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="club-email">Contact email</Label>
        <Input
          id="club-email"
          type="email"
          value={values.contact_email}
          onChange={(e) => set('contact_email', e.target.value)}
          placeholder="yourclub@usask.ca"
          aria-invalid={!!errors.contact_email}
          aria-describedby="club-email-error"
        />
        <FieldFooter id="club-email-error" error={errors.contact_email} />
        <label className="flex items-center justify-between gap-3 text-sm">
          Show this email on the club page
          <Switch checked={values.contact_email_public} onCheckedChange={(checked) => set('contact_email_public', checked)} />
        </label>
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
