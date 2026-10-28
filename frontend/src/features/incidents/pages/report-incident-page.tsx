// Owner: Mir Shabab Hasnat (S1). US-2.1A structured incident report, built
// as reference screen 05 "Report incident form" (docs/team-plan.md §6).
import { isAxiosError } from 'axios'
import { format } from 'date-fns'
import { type FormEvent, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { Page } from '@/components/page'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { cn } from '@/lib/utils'
import type { Building } from '@/types/building'
import { createIncident, fetchBuildings, fetchCategories } from '../api'
import { type LatLng, LocationPicker } from '../components/location-picker'
import { SEVERITIES, SEVERITY_LABEL, SEVERITY_PRESSED } from '../severity'
import type { IncidentCategory, IncidentCreated, Severity } from '../types'

const DESCRIPTION_MIN = 10
const DESCRIPTION_MAX = 2000

type Field = 'occurred_at' | 'category_id' | 'severity' | 'description' | 'location' | 'building_id' | 'location_text'
type FieldErrors = Partial<Record<Field, string>>

// Backend field names → the form field that shows the error.
const SERVER_FIELD: Record<string, Field> = {
  occurred_at: 'occurred_at',
  category_id: 'category_id',
  severity: 'severity',
  description: 'description',
  latitude: 'location',
  longitude: 'location',
  building_id: 'building_id',
  location_text: 'location_text',
}

// Top-to-bottom order, for focusing the first invalid field.
const FIELD_ORDER: Field[] = ['occurred_at', 'category_id', 'severity', 'description', 'location', 'building_id', 'location_text']

function nowParts() {
  const now = new Date()
  return { date: format(now, 'yyyy-MM-dd'), time: format(now, 'HH:mm') }
}

function emptyForm() {
  return {
    ...nowParts(),
    categoryId: null as number | null,
    severity: null as Severity | null,
    description: '',
    location: null as LatLng | null,
    buildingId: null as number | null,
    locationText: '',
    anonymous: false,
  }
}

type FormState = ReturnType<typeof emptyForm>

function validate(form: FormState): FieldErrors {
  const errors: FieldErrors = {}
  const occurred = new Date(`${form.date}T${form.time}`)
  if (!form.date || !form.time || Number.isNaN(occurred.getTime())) {
    errors.occurred_at = 'Choose when it happened'
  } else if (occurred.getTime() > Date.now() + 60_000) {
    errors.occurred_at = "That's in the future"
  }
  if (form.categoryId === null) errors.category_id = 'Choose a category'
  if (form.severity === null) errors.severity = 'Choose a severity'
  const description = form.description.trim()
  if (description.length < DESCRIPTION_MIN) errors.description = `Describe it in at least ${DESCRIPTION_MIN} characters`
  else if (description.length > DESCRIPTION_MAX) errors.description = `Keep it under ${DESCRIPTION_MAX} characters`
  if (!form.location) errors.location = 'Drop a pin where it happened'
  return errors
}

/** FastAPI 422 `detail` → per-field messages. */
function serverFieldErrors(detail: unknown): FieldErrors | null {
  if (!Array.isArray(detail)) return null
  const errors: FieldErrors = {}
  for (const item of detail as { loc?: unknown[]; msg?: string }[]) {
    const field = SERVER_FIELD[String(item.loc?.[1] ?? '')]
    if (field && !errors[field]) errors[field] = (item.msg ?? 'Invalid value').replace(/^Value error, /, '')
  }
  return Object.keys(errors).length ? errors : null
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null
  return (
    <p id={id} className="font-mono text-[11px] tracking-wide text-destructive uppercase">
      {message}
    </p>
  )
}

export function ReportIncidentPage() {
  const [categories, setCategories] = useState<IncidentCategory[] | null>(null)
  const [buildings, setBuildings] = useState<Building[]>([])
  const [loadError, setLoadError] = useState(false)

  const [form, setForm] = useState<FormState>(emptyForm)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [created, setCreated] = useState<IncidentCreated | null>(null)

  // Bumped by Retry to re-run the fetch effect.
  const [loadAttempt, setLoadAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    Promise.all([fetchCategories(), fetchBuildings()]).then(
      ([nextCategories, nextBuildings]) => {
        if (cancelled) return
        setCategories(nextCategories)
        setBuildings(nextBuildings)
      },
      () => !cancelled && setLoadError(true),
    )
    return () => {
      cancelled = true
    }
  }, [loadAttempt])

  const retryLoad = () => {
    setLoadError(false)
    setLoadAttempt((n) => n + 1)
  }

  // Editing a field clears its error, keeping the rest highlighted.
  const update = <K extends keyof FormState>(key: K, value: FormState[K], field?: Field) => {
    setForm((current) => ({ ...current, [key]: value }))
    if (field) setErrors((current) => ({ ...current, [field]: undefined }))
  }

  const focusFirst = (fieldErrors: FieldErrors) => {
    const first = FIELD_ORDER.find((field) => fieldErrors[field])
    if (first) document.getElementById(`incident-${first}`)?.focus()
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setFormError(null)

    const fieldErrors = validate(form)
    setErrors(fieldErrors)
    if (Object.keys(fieldErrors).length > 0) {
      focusFirst(fieldErrors)
      return
    }

    setSubmitting(true)
    try {
      const result = await createIncident({
        occurred_at: new Date(`${form.date}T${form.time}`).toISOString(),
        category_id: form.categoryId!,
        severity: form.severity!,
        description: form.description.trim(),
        latitude: form.location!.latitude,
        longitude: form.location!.longitude,
        building_id: form.buildingId,
        location_text: form.locationText.trim() || null,
        is_anonymous: form.anonymous,
      })
      setCreated(result)
      toast.success(`Report ${result.reference} submitted`)
    } catch (error) {
      const fromServer = isAxiosError(error) && error.response?.status === 422 ? serverFieldErrors(error.response.data?.detail) : null
      if (fromServer) {
        setErrors(fromServer)
        focusFirst(fromServer)
      } else {
        setFormError("Couldn't submit your report. Please try again.")
      }
    } finally {
      setSubmitting(false)
    }
  }

  const reportAnother = () => {
    setForm(emptyForm())
    setErrors({})
    setFormError(null)
    setCreated(null)
  }

  if (created) {
    return (
      <Page eyebrow="Report an incident" title="Got it. Thanks.">
        <div className="max-w-xl overflow-hidden rounded-xl border-2 border-foreground bg-card shadow-hard-lg">
          <div className="border-b-2 border-foreground bg-brand-mint px-5 py-2.5 text-eyebrow text-ink">Report submitted</div>
          <div className="flex flex-col gap-4 p-6">
            <div>
              <div className="text-eyebrow text-muted-foreground">Reference number</div>
              <div className="font-display text-[56px] leading-none">{created.reference}</div>
            </div>
            <p className="text-[15px] text-muted-foreground">
              An admin will review it before it shows on the heat map. You can track its status in My reports.
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              <Button render={<Link to="/incidents/mine" />} nativeButton={false} className="justify-between">
                My reports <span className="text-lg leading-none">↗</span>
              </Button>
              <Button variant="outline" onClick={reportAnother} className="justify-between">
                Report another <span className="text-lg leading-none">+</span>
              </Button>
            </div>
          </div>
        </div>
      </Page>
    )
  }

  const hasErrors = Object.values(errors).some(Boolean)
  const descriptionLength = form.description.trim().length

  return (
    <Page eyebrow="Report an incident" title="Something broken?">
      <form
        noValidate
        onSubmit={handleSubmit}
        className="overflow-hidden rounded-xl border-2 border-foreground bg-card shadow-hard-lg"
      >
        <div className="grid gap-x-5 gap-y-5 p-5 [grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr))] sm:p-6">
          {/* When */}
          <div className="flex flex-col gap-2">
            <Label htmlFor="incident-occurred_at">When did it happen?</Label>
            <div className="grid grid-cols-[1fr_auto] gap-2">
              <Input
                id="incident-occurred_at"
                type="date"
                value={form.date}
                max={format(new Date(), 'yyyy-MM-dd')}
                onChange={(e) => update('date', e.target.value, 'occurred_at')}
                aria-invalid={!!errors.occurred_at || undefined}
                aria-describedby="incident-occurred_at-error"
              />
              <Input
                type="time"
                aria-label="Time"
                value={form.time}
                onChange={(e) => update('time', e.target.value, 'occurred_at')}
                aria-invalid={!!errors.occurred_at || undefined}
                className="w-32"
              />
            </div>
            <FieldError id="incident-occurred_at-error" message={errors.occurred_at} />
          </div>

          {/* Severity */}
          <div className="flex flex-col gap-2">
            <Label id="incident-severity-label">Severity</Label>
            <ToggleGroup
              id="incident-severity"
              tabIndex={-1}
              aria-labelledby="incident-severity-label"
              aria-describedby="incident-severity-error"
              spacing={0}
              variant="outline"
              value={form.severity ? [form.severity] : []}
              onValueChange={(value) => update('severity', (value[0] as Severity | undefined) ?? null, 'severity')}
              className={cn('w-full outline-none', errors.severity && 'rounded-sm ring-3 ring-destructive/40')}
            >
              {SEVERITIES.map((severity) => (
                <ToggleGroupItem
                  key={severity}
                  value={severity}
                  className={cn('h-11 flex-1 font-mono text-[13px] uppercase', SEVERITY_PRESSED[severity])}
                >
                  {SEVERITY_LABEL[severity]}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
            <FieldError id="incident-severity-error" message={errors.severity} />
          </div>

          {/* Category */}
          <div className="col-span-full flex flex-col gap-2">
            <Label id="incident-category_id-label">
              Category <span className="text-muted-foreground">· routes it to the right department</span>
            </Label>
            {categories === null && !loadError ? (
              <div className="flex gap-2">
                {[0, 1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-9 w-32 rounded-full" />
                ))}
              </div>
            ) : loadError ? (
              <div className="flex items-center gap-3">
                <p className="font-mono text-[12px] text-destructive uppercase">Couldn't load categories</p>
                <Button type="button" variant="outline" size="sm" onClick={retryLoad}>
                  Retry
                </Button>
              </div>
            ) : (
              <ToggleGroup
                id="incident-category_id"
                tabIndex={-1}
                aria-labelledby="incident-category_id-label"
                aria-describedby="incident-category_id-error"
                value={form.categoryId === null ? [] : [String(form.categoryId)]}
                onValueChange={(value) => update('categoryId', value[0] ? Number(value[0]) : null, 'category_id')}
                className={cn('flex-wrap rounded-full outline-none', errors.category_id && 'ring-3 ring-destructive/40')}
              >
                {categories!.map((category) => (
                  <ToggleGroupItem key={category.id} value={String(category.id)}>
                    {category.name}
                    {category.is_dangerous && (
                      <span className="font-mono text-[11px] text-brand-red group-data-pressed/toggle:text-brand-orange">
                        · urgent
                      </span>
                    )}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            )}
            <FieldError id="incident-category_id-error" message={errors.category_id} />
          </div>

          {/* Description */}
          <div className="col-span-full flex flex-col gap-2">
            <div className="flex items-end justify-between gap-3">
              <Label htmlFor="incident-description">What happened?</Label>
              <span
                className={cn(
                  'font-mono text-[11px] text-muted-foreground',
                  (descriptionLength > DESCRIPTION_MAX || (errors.description && descriptionLength < DESCRIPTION_MIN)) &&
                    'text-destructive',
                )}
              >
                {descriptionLength} / {DESCRIPTION_MAX}
              </span>
            </div>
            <Textarea
              id="incident-description"
              rows={4}
              value={form.description}
              onChange={(e) => update('description', e.target.value, 'description')}
              placeholder="e.g. Water leaking from the ceiling outside room 146, the floor is slippery."
              aria-invalid={!!errors.description || undefined}
              aria-describedby="incident-description-error"
              className="min-h-28"
            />
            <FieldError id="incident-description-error" message={errors.description} />
          </div>

          {/* Location */}
          <div className="col-span-full flex flex-col gap-2">
            <Label>Where?</Label>
            <LocationPicker
              id="incident-location"
              value={form.location}
              onChange={(location) => update('location', location, 'location')}
              buildings={buildings}
              buildingId={form.buildingId}
              onBuildingChange={(id) => update('buildingId', id, 'building_id')}
              invalid={!!errors.location}
            />
            <FieldError id="incident-location-error" message={errors.location ?? errors.building_id} />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="incident-location_text">
              Location notes <span className="text-muted-foreground">· optional</span>
            </Label>
            <Input
              id="incident-location_text"
              value={form.locationText}
              maxLength={200}
              onChange={(e) => update('locationText', e.target.value, 'location_text')}
              placeholder="e.g. 2nd floor, by the east stairs"
              aria-invalid={!!errors.location_text || undefined}
            />
            <FieldError id="incident-location_text-error" message={errors.location_text} />
          </div>

          {/* Anonymous toggle row */}
          <label className="flex cursor-pointer items-center justify-between gap-4 self-end rounded-lg border-2 border-foreground bg-background px-4 py-3">
            <span className="flex flex-col">
              <span className="font-bold">Report anonymously</span>
              <span className="text-sm text-muted-foreground">Admins won't see your name.</span>
            </span>
            <Switch checked={form.anonymous} onCheckedChange={(checked) => update('anonymous', checked)} />
          </label>
        </div>

        {/* Footer strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t-2 border-foreground bg-brand-orange px-5 py-3 text-ink sm:px-6">
          <p role="status" className="font-mono text-[12px] tracking-wide uppercase">
            {formError ?? (hasErrors ? 'Fix the highlighted fields above' : 'Reviewed by an admin, then shown on the heat map')}
          </p>
          <Button type="submit" disabled={submitting || categories === null} className="min-w-52 justify-between">
            {submitting ? 'Submitting...' : 'Submit report'} <span className="text-lg leading-none">↗</span>
          </Button>
        </div>
      </form>
    </Page>
  )
}
