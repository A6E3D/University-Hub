// Owner: Muhammad Abeed Hassan (event management pages; taken over from
// Borhan's B4 with his OK - the backend for these pages is his, unchanged).
//
// One form for BOTH /events/new/club and /events/:id/edit, so the two screens can
// never drift apart. It is reference screen 04 "New event form" in
// docs/team-plan.md section 6: one big card, an auto-fit field grid and a
// coloured footer strip holding the status message + the submit buttons.
import { type FormEvent, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { format, parseISO } from 'date-fns'
import { toast } from 'sonner'
import axios from 'axios'
import { Crop, ImageUp, ShuffleIcon, Trash2 } from 'lucide-react'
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
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { ImageCropper } from '@/features/clubs/portfolio/image-cropper'
import {
  ACCEPTED_IMAGE_TYPES,
  checkImageFile,
  removeEventImage,
  uploadClubImage,
} from '@/features/clubs/portfolio/storage'
import { createEvent, publishEvent, updateEvent, type EventWriteBody } from '@/features/events/api'
import { EventPoster } from '@/features/events/components/event-poster'
import { apiErrorMessage, formatCost, formatEventWhen } from '@/features/events/format'
import type { ClubRef, EventDetail } from '@/features/events/types'
import { FieldError, FieldFooter, Section } from '@/components/form-parts'
import { cn } from '@/lib/utils'
import type { Building } from '@/types/building'

// ---------------------------------------------------------------------------
// Form state
// ---------------------------------------------------------------------------

/** Everything the inputs hold, as strings, because that's what inputs give us.
 * Converted to the API shape (EventWriteBody) only on submit. */
type Values = {
  clubId: string
  title: string
  description: string
  start: string // "yyyy-MM-ddTHH:mm" - the format <input type="datetime-local"> uses
  end: string
  isFree: boolean
  cost: string
  posterUrl: string
  /** 'auto' = generated stock photo, 'url' = the organizer's own link,
   * 'upload' = a file from their computer (held in component state, not here:
   * Values only holds strings). */
  posterMode: 'auto' | 'url' | 'upload'
  /** Bumped by the Shuffle button to get a different auto image. */
  posterSalt: number
  freeFood: boolean
  whatToBring: string
  locationText: string
  buildingId: string
}

/** Keys are the BACKEND's field names (club_id, start_time, ...), so a 422 from
 * the server and a client-side check land on the same field with no mapping. */
type Errors = Record<string, string>

// Radix/Base UI selects can't hold "no value" as ''. This sentinel stands for
// "no building", same trick as the pin placement control.
const NO_BUILDING = 'none'

// Same grace the backend uses (START_TIME_GRACE in services/events.py): a form
// filled in "for right now" isn't rejected because a minute went by.
const START_GRACE_MS = 5 * 60 * 1000

// Soft client-side limits (shorter than anything the backend/DB allows, so
// they can never cause a server error). They keep titles readable on cards
// and stop an accidental paste of a whole document.
const TITLE_MAX = 100
const DESCRIPTION_MAX = 2000
// Preset durations in minutes -> label.
const DURATION_PRESETS: [number, string][] = [
  [30, '30 minutes'],
  [60, '1 hour'],
  [90, '1.5 hours'],
  [120, '2 hours'],
  [180, '3 hours'],
  [240, '4 hours'],
  [480, 'All day (8 hours)'],
]

const errorRing = 'border-destructive ring-3 ring-destructive/20'
// Event photos are shown 16:9 (the stock photo is 800x450), so uploads are
// cropped to the same shape. 1600px wide is plenty for a card and the page.
const POSTER_ASPECT = 16 / 9
const POSTER_MAX_WIDTH = 1600
const LOCAL_INPUT_FORMAT = "yyyy-MM-dd'T'HH:mm"

/** Stock photo for an event with no poster of its own.
 *
 * Decision: picsum.photos gives a real, good-looking photo from a *seed*, and
 * the same seed always returns the same photo, so the URL we save keeps
 * showing the same image. The seed is built from club + title (+ a shuffle
 * counter), so each event gets its own picture. It is a plain https URL, which
 * is all the backend's poster_url accepts (no data: URIs), and every page
 * already shows it through EventPoster, which falls back to the hatched
 * placeholder if the site is unreachable. The photo is random, NOT about the
 * topic - that needs a real image-search API, which is out of scope for now. */
function autoPosterUrl(clubName: string, title: string, salt: number): string {
  const seed = `${clubName}-${title}-${salt}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return `https://picsum.photos/seed/${seed || 'university-hub'}/800/450`
}

/** `start` + `minutes`, as a datetime-local value. Empty if `start` is invalid. */
function addMinutes(start: string, minutes: number): string {
  const d = new Date(start)
  if (Number.isNaN(d.getTime())) return ''
  return format(new Date(d.getTime() + minutes * 60_000), LOCAL_INPUT_FORMAT)
}

/** "2 h 30 min" for a duration that isn't one of the presets. */
const describeMinutes = (m: number) => `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`

/** ISO from the API -> the value a datetime-local input wants (browser time). */
const toLocalInput = (iso: string) => format(parseISO(iso), LOCAL_INPUT_FORMAT)

/** datetime-local value (no timezone) -> ISO with offset. `new Date(...)` reads
 * it in the browser's timezone, which is what the organizer meant. The
 * backend treats a bare timestamp as UTC, so we must always send the offset. */
const fromLocalInput = (value: string) => new Date(value).toISOString()

function initialValues(event: EventDetail | undefined, clubs: ClubRef[], defaultClubId?: number): Values {
  if (event) {
    return {
      // Only club events open in this form (student events aren't editable).
      clubId: event.club ? String(event.club.id) : '',
      title: event.title,
      description: event.description,
      start: toLocalInput(event.start_time),
      end: toLocalInput(event.end_time),
      isFree: event.is_free,
      cost: event.is_free ? '' : String(event.cost),
      posterUrl: event.poster_url ?? '',
      // Editing keeps whatever poster the event has (own URL); only an event
      // with no poster defaults to a generated one.
      posterMode: event.poster_url ? 'url' : 'auto',
      posterSalt: 0,
      freeFood: event.free_food,
      whatToBring: event.what_to_bring ?? '',
      locationText: event.location_text,
      buildingId: event.building_id === null ? NO_BUILDING : String(event.building_id),
    }
  }
  // New event: default to the next full hour, one hour long, so the date
  // fields start valid and the organizer only has to adjust them.
  const start = new Date()
  start.setHours(start.getHours() + 1, 0, 0, 0)
  const end = new Date(start.getTime() + 60 * 60 * 1000)
  return {
    // A club executive usually runs exactly one club: pre-select it.
    clubId:
      defaultClubId !== undefined && clubs.some((c) => c.id === defaultClubId)
        ? String(defaultClubId)
        : clubs.length === 1
          ? String(clubs[0].id)
          : '',
    title: '',
    description: '',
    start: format(start, LOCAL_INPUT_FORMAT),
    end: format(end, LOCAL_INPUT_FORMAT),
    isFree: true,
    cost: '',
    posterUrl: '',
    posterMode: 'auto',
    posterSalt: 0,
    freeFood: false,
    whatToBring: '',
    locationText: '',
    buildingId: NO_BUILDING,
  }
}

// ---------------------------------------------------------------------------
// Validation (mirrors EventWrite + services/events.py; the server stays the
// authority, this just gives instant feedback without a round trip)
// ---------------------------------------------------------------------------

function validate(values: Values, event: EventDetail | undefined): Errors {
  const errors: Errors = {}
  if (!values.clubId) errors.club_id = 'Pick the club hosting this event'
  if (!values.title.trim()) errors.title = 'Give the event a title'
  if (!values.description.trim()) errors.description = 'Tell students what the event is about'
  if (!values.locationText.trim()) errors.location_text = 'Say where it is, e.g. "Room 201"'

  const start = new Date(values.start)
  const end = new Date(values.end)
  if (!values.start || Number.isNaN(start.getTime())) errors.start_time = 'Pick a start date and time'
  if (!values.end || Number.isNaN(end.getTime())) errors.end_time = 'Pick an end date and time'

  if (!errors.start_time && !errors.end_time && end <= start) errors.end_time = 'End time must be after the start time'

  // Past-start rule: always for a new event, but when EDITING only if the start
  // was changed, so an organizer can still fix the description of an event
  // that is already under way (same rule as update_event on the backend).
  const startUnchanged = event !== undefined && values.start === toLocalInput(event.start_time)
  if (!errors.start_time && !startUnchanged && start.getTime() < Date.now() - START_GRACE_MS) {
    errors.start_time = "Start time can't be in the past"
  }

  if (!values.isFree) {
    const cost = Number(values.cost)
    if (values.cost.trim() === '' || Number.isNaN(cost)) errors.cost = 'Enter a price, or switch on "Free event"'
    else if (cost <= 0) errors.cost = 'Enter a price above $0, or switch on "Free event"'
    // Backend column is Decimal(8, 2): at most 2 decimals and < 1,000,000.
    else if (!/^\d+(\.\d{1,2})?$/.test(values.cost.trim())) errors.cost = 'Use at most 2 decimals, e.g. 5.50'
    else if (cost >= 1_000_000) errors.cost = 'That price is too high'
  }

  const poster = values.posterUrl.trim()
  if (values.posterMode === 'url' && poster && !/^https?:\/\//.test(poster)) errors.poster_url = 'Poster URL must start with http:// or https://'
  return errors
}

/** Same shape as clubs/api.ts `fieldErrors`, but for event fields: FastAPI's
 * 422 `detail` is a list of { loc: ["body", "<field>"], msg }. */
function serverFieldErrors(error: unknown): Errors {
  if (!axios.isAxiosError(error) || error.response?.status !== 422) return {}
  const detail: unknown = error.response.data?.detail
  if (!Array.isArray(detail)) return {}
  const out: Errors = {}
  for (const item of detail as { loc?: unknown[]; msg?: string }[]) {
    const field = item.loc?.[1]
    if (typeof field === 'string' && item.msg) out[field] ??= item.msg
  }
  return out
}

// ---------------------------------------------------------------------------
// Small presentational pieces
// ---------------------------------------------------------------------------

/** The design's "toggle row": bold title, muted sub-line, a Switch on the right. */
function ToggleRow({
  id,
  title,
  hint,
  checked,
  onChange,
  tone,
}: {
  id: string
  title: string
  hint: string
  checked: boolean
  onChange: (checked: boolean) => void
  /** Tint used while the switch is on, so an active option is visible at a glance. */
  tone: string
}) {
  return (
    <div
      className={cn(
        'flex items-center justify-between gap-4 rounded-lg border-2 border-foreground p-3.5 transition-colors',
        checked ? `${tone} text-ink` : 'bg-background',
      )}
    >
      <div className="min-w-0">
        <Label htmlFor={id} className="text-sm font-bold normal-case">
          {title}
        </Label>
        <p className={cn('text-sm', checked ? 'text-ink/80' : 'text-muted-foreground')}>{hint}</p>
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onChange} aria-label={title} />
    </div>
  )
}

// ---------------------------------------------------------------------------
// The form
// ---------------------------------------------------------------------------

export function EventForm({
  event,
  clubs,
  buildings,
  defaultClubId,
}: {
  /** Club to pre-select when creating (from ?club=). Ignored if not hostable. */
  defaultClubId?: number
  /** Present when editing; absent when creating. */
  event?: EventDetail
  /** From GET /events/hostable-clubs. */
  clubs: ClubRef[]
  /** From GET /buildings. */
  buildings: Building[]
}) {
  const navigate = useNavigate()
  const editing = event !== undefined
  const [values, setValues] = useState<Values>(() => initialValues(event, clubs, defaultClubId))
  const [errors, setErrors] = useState<Errors>({})
  const [submitting, setSubmitting] = useState(false)
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  // Photo from a file (Abeed, 2026-11-26). Decisions:
  // - The file is uploaded on Save, not when picked, so cancelling the form
  //   leaves nothing behind in storage (same rule as the club logo/cover).
  // - It goes to the HOSTING club's folder (clubs/<id>/event/): the storage
  //   policy only lets that club's executives write there, which matches who
  //   may create the event. No new SQL needed.
  // - `posterOriginal` is the photo before cropping, so Crop always starts
  //   from the whole picture instead of cropping a crop.
  // - `uploaded` remembers a finished upload: if saving the event then fails
  //   (e.g. a missing field) and the organizer retries, the same file isn't
  //   uploaded twice.
  const posterInput = useRef<HTMLInputElement>(null)
  const [posterFile, setPosterFile] = useState<File | null>(null)
  const [posterOriginal, setPosterOriginal] = useState<File | null>(null)
  const [cropping, setCropping] = useState<{ source: File; first: boolean } | null>(null)
  const uploaded = useRef<{ file: File; clubId: number; url: string } | null>(null)
  // Local preview of the chosen file; released when replaced or the form closes.
  const posterPreview = useMemo(() => (posterFile ? URL.createObjectURL(posterFile) : null), [posterFile])
  useEffect(
    () => () => {
      if (posterPreview) URL.revokeObjectURL(posterPreview)
    },
    [posterPreview],
  )
  // Snapshot of the starting values, to tell whether the organizer typed anything.
  const [initialJson] = useState(() => JSON.stringify(values))
  const dirty = JSON.stringify(values) !== initialJson || posterFile !== null
  // Set right before we navigate away after a successful save, so the
  // "leave site?" prompt below doesn't fire on our own redirect.
  const leavingRef = useRef(false)

  // Closing/reloading the tab with unsaved work asks first. Decision: only the
  // browser-level prompt, not in-app navigation. App uses <Routes>, which has
  // no navigation blocker (that needs a data router), so clicking a nav link
  // still leaves silently; the Cancel button below covers the form's own exit.
  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => {
      if (leavingRef.current) return
      e.preventDefault()
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  /** Start time moved: keep the event the same length by moving the end too
   * (like every calendar app), instead of leaving an end before the start. */
  const changeStart = (next: string) => {
    setValues((prev) => {
      const oldStart = new Date(prev.start).getTime()
      const oldEnd = new Date(prev.end).getTime()
      const newStart = new Date(next).getTime()
      const length = oldEnd - oldStart
      const end =
        Number.isNaN(newStart) || Number.isNaN(length) || length <= 0
          ? prev.end
          : format(new Date(newStart + length), LOCAL_INPUT_FORMAT)
      return { ...prev, start: next, end }
    })
    setErrors(({ start_time: _s, end_time: _e, ...rest }) => {
      void _s
      void _e
      return rest
    })
  }

  // Edit case: the event's own club might not be in the hostable list (e.g. a
  // general admin looking at a club they aren't an executive of is still fine,
  // but be defensive) - always offer the current club so the Select isn't blank.
  const clubOptions =
    event?.club && !clubs.some((c) => c.id === event.club?.id) ? [event.club, ...clubs] : clubs

  const set = <K extends keyof Values>(key: K, value: Values[K], errorKey?: string) => {
    setValues((prev) => ({ ...prev, [key]: value }))
    // Editing a field clears ITS error only, so the rest stay visible.
    if (errorKey) {
      setErrors((prev) => {
        if (!(errorKey in prev)) return prev
        const { [errorKey]: _removed, ...rest } = prev
        void _removed
        return rest
      })
    }
  }

  const clubItems = Object.fromEntries(clubOptions.map((c) => [String(c.id), c.name]))
  const buildingItems: Record<string, string> = {
    [NO_BUILDING]: 'No building',
    ...Object.fromEntries(buildings.map((b) => [String(b.id), b.code ? `${b.name} (${b.code})` : b.name])),
  }

  // Current length in minutes (from start/end), for the Duration select. Falls
  // back to 60 while the dates are invalid so the Select always has a value.
  const lengthMin = Math.round((new Date(values.end).getTime() - new Date(values.start).getTime()) / 60_000)
  const durationMin = Number.isFinite(lengthMin) && lengthMin > 0 ? lengthMin : 60
  const durationItems: Record<string, string> = {
    ...Object.fromEntries(DURATION_PRESETS.map(([m, label]) => [String(m), label])),
    // An existing event with an unusual length keeps it as its own option.
    ...(DURATION_PRESETS.some(([m]) => m === durationMin)
      ? {}
      : { [String(durationMin)]: `Custom (${describeMinutes(durationMin)})` }),
  }
  const clubName = clubItems[values.clubId] ?? ''
  const autoPoster = autoPosterUrl(clubName, values.title.trim(), values.posterSalt)
  // What is saved AND what the preview shows: one source, so they can't differ.
  // In upload mode the preview is the local file; save() swaps in the uploaded
  // URL, because a blob: address means nothing to anyone else.
  const posterUrl =
    values.posterMode === 'auto'
      ? autoPoster
      : values.posterMode === 'upload'
        ? posterPreview
        : /^https?:\/\//.test(values.posterUrl.trim())
        ? values.posterUrl.trim()
        : null

  // Preview "when": only once both dates parse and are in order.
  const startDate = new Date(values.start)
  const endDate = new Date(values.end)
  const when =
    !Number.isNaN(startDate.getTime()) && !Number.isNaN(endDate.getTime()) && endDate > startDate
      ? formatEventWhen(startDate.toISOString(), endDate.toISOString())
      : null
  const building = buildings.find((b) => String(b.id) === values.buildingId)
  // Same rule as the event page: the free-text location is only added when it
  // says more than the building ("Place Riel" + "Place Riel Level 2" -> just
  // the longer one; "Engineering Building" + "room 2B01" -> both).
  const locationText = values.locationText.trim()
  const where =
    building && locationText && !locationText.toLowerCase().includes(building.name.toLowerCase())
      ? `${building.name} · ${locationText}`
      : locationText || building?.name || ''
  const previewCost = values.isFree ? 0 : Number(values.cost) || 0

  const pickPoster = (picked: File | undefined) => {
    if (!picked) return
    const problem = checkImageFile(picked)
    if (problem) {
      setErrors((prev) => ({ ...prev, poster_url: problem }))
      return
    }
    setErrors((prev) => {
      const next = { ...prev }
      delete next.poster_url
      return next
    })
    setPosterFile(picked)
    setPosterOriginal(picked)
    // Open the crop editor straight away: picking a photo is when you frame it.
    setCropping({ source: picked, first: true })
  }

  /** Save the event; when `publish` is true also publish it straight away. */
  const save = async (publish: boolean) => {
    if (submitting) return
    const found = validate(values, event)
    if (values.posterMode === 'upload' && !posterFile) {
      found.poster_url = 'Choose a photo, or switch to Auto image or My own URL.'
    }
    setErrors(found)
    if (Object.keys(found).length > 0) {
      toast.error('Fix the highlighted fields and try again')
      return
    }

    const body: EventWriteBody = {
      club_id: Number(values.clubId),
      title: values.title.trim(),
      description: values.description.trim(),
      // If the organizer didn't touch a time, send the ORIGINAL value back:
      // datetime-local drops seconds, and a "changed" start would make the
      // backend re-run its past-start check on an event already under way.
      start_time:
        event && values.start === toLocalInput(event.start_time) ? event.start_time : fromLocalInput(values.start),
      end_time: event && values.end === toLocalInput(event.end_time) ? event.end_time : fromLocalInput(values.end),
      cost: values.isFree ? 0 : Number(values.cost),
      // Upload mode: filled in right after the upload below.
      poster_url: values.posterMode === 'upload' ? null : posterUrl,
      free_food: values.freeFood,
      what_to_bring: values.whatToBring.trim() || null,
      location_text: values.locationText.trim(),
      building_id: values.buildingId === NO_BUILDING ? null : Number(values.buildingId),
    }

    setSubmitting(true)
    try {
      if (values.posterMode === 'upload' && posterFile) {
        try {
          const clubId = Number(values.clubId)
          const done = uploaded.current
          if (done && done.file === posterFile && done.clubId === clubId) {
            body.poster_url = done.url
          } else {
            body.poster_url = await uploadClubImage(clubId, 'event', posterFile)
            uploaded.current = { file: posterFile, clubId, url: body.poster_url }
          }
        } catch (err) {
          // Nothing was saved yet, so say so and let them try again.
          const message = err instanceof Error ? err.message : "Couldn't upload the photo."
          setErrors({ poster_url: message })
          toast.error(message)
          return
        }
      }
      const saved = editing ? await updateEvent(event.id, body) : await createEvent(body)
      // The old uploaded photo is only deleted once the event no longer uses it.
      if (editing && event.poster_url && event.poster_url !== body.poster_url) void removeEventImage(event.poster_url)

      if (publish && saved.status !== 'published') {
        try {
          await publishEvent(saved.id)
        } catch (error) {
          // The event IS saved; only the publish step failed (e.g. it already
          // ended). Say so plainly instead of pretending nothing happened.
          toast.error(`Saved, but couldn't publish: ${apiErrorMessage(error, 'try again from Manage events')}`)
          leavingRef.current = true
          navigate('/events/manage')
          return
        }
      }

      toast.success(
        publish ? 'Event published' : editing ? 'Changes saved' : 'Saved as a draft - publish it when you are ready',
      )
      leavingRef.current = true
      navigate('/events/manage')
    } catch (error) {
      // Server-side 422s are mapped onto their fields; the entered values are
      // kept (AT: "highlight missing fields, keep what was typed").
      const mapped = serverFieldErrors(error)
      setErrors(mapped)
      toast.error(
        Object.keys(mapped).length > 0
          ? 'Fix the highlighted fields and try again'
          : apiErrorMessage(error, "Couldn't save the event. Try again."),
      )
    } finally {
      setSubmitting(false)
    }
  }

  /** Cancel = leave the form. Asks first only if something was typed. */
  const cancel = () => (dirty ? setConfirmDiscard(true) : navigate('/events/manage'))

  const firstError = Object.values(errors)[0]
  const alreadyPublished = event?.status === 'published'

  return (
    // Two columns on wide screens: the form on the left, a live preview of
    // the event card on the right (it also fills what used to be empty space).
    <div className="grid w-full items-start gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
    <form
      noValidate
      onSubmit={(e: FormEvent) => {
        // Enter in a text field = the safe action (save), never publish by accident.
        e.preventDefault()
        void save(alreadyPublished)
      }}
      className="min-w-0 overflow-hidden rounded-xl border-2 border-foreground bg-card shadow-hard-lg"
    >
      <div className="flex items-center justify-between border-b-2 border-foreground bg-brand-pink px-5 py-2.5 text-eyebrow text-ink sm:px-7">
        <span>{editing ? 'Edit event' : 'New event'}</span>
        <span>{alreadyPublished ? 'Published' : 'Draft until you publish'}</span>
      </div>
      {/* Decision: a fixed 2-column grid (1 on phones) with deliberate pairs,
          instead of auto-fit, which left empty slots beside single fields. */}
      <div className="grid grid-cols-1 gap-x-5 gap-y-4 p-5 sm:grid-cols-2 sm:p-7">
        <Section tone="pink">Basics</Section>
        <div className="flex flex-col gap-2">
          <Label id="event-club-label">Hosting club</Label>
          <Select
            value={values.clubId || null}
            onValueChange={(v) => set('clubId', v ?? '', 'club_id')}
            items={clubItems}
            disabled={submitting}
          >
            <SelectTrigger
              className={cn('w-full', errors.club_id && errorRing)}
              aria-labelledby="event-club-label"
              aria-invalid={!!errors.club_id}
            >
              <SelectValue placeholder="Pick a club" />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(clubItems).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FieldError id="event-club-error" message={errors.club_id} />
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="event-title">Title</Label>
          <Input
            id="event-title"
            maxLength={TITLE_MAX}
            value={values.title}
            onChange={(e) => set('title', e.target.value, 'title')}
            placeholder="e.g. Rocket launch night"
            aria-invalid={!!errors.title}
            aria-describedby="event-title-error"
            className={cn(errors.title && errorRing)}
          />
          <FieldFooter id="event-title-error" error={errors.title} length={values.title.length} max={TITLE_MAX} />
        </div>

        <div className="col-span-full flex flex-col gap-2">
          <Label htmlFor="event-description">Description</Label>
          <Textarea
            id="event-description"
            maxLength={DESCRIPTION_MAX}
            rows={5}
            value={values.description}
            onChange={(e) => set('description', e.target.value, 'description')}
            placeholder="What happens, who it's for, anything people should know."
            aria-invalid={!!errors.description}
            aria-describedby="event-description-error"
            className={cn(errors.description && errorRing)}
          />
          <FieldFooter
            id="event-description-error"
            error={errors.description}
            length={values.description.length}
            max={DESCRIPTION_MAX}
          />
        </div>

        <Section tone="mint">When &amp; where</Section>

        {/* Native datetime-local instead of the shadcn Calendar: one control
            for date + time, free keyboard entry and a native picker on phones
            (the 375px requirement), with far less code to get wrong. */}
        <div className="flex flex-col gap-2">
          <Label htmlFor="event-start">Starts</Label>
          <Input
            id="event-start"
            type="datetime-local"
            value={values.start}
            onChange={(e) => changeStart(e.target.value)}
            aria-invalid={!!errors.start_time}
            aria-describedby="event-start-error"
            className={cn(errors.start_time && errorRing)}
          />
          <FieldError id="event-start-error" message={errors.start_time} />
        </div>

        {/* Decision: no separate "Ends" field. Most club events are "an hour or
            two", so the organizer picks a duration and we send
            end_time = start + duration (the backend still requires an end time:
            it is what makes an event expire from the map). Editing an event
            whose length isn't one of the presets keeps it as a "Custom" option. */}
        <div className="flex flex-col gap-2">
          <Label id="event-duration-label">Duration</Label>
          <Select
            value={String(durationMin)}
            onValueChange={(v) => {
              const end = addMinutes(values.start, Number(v))
              if (end) set('end', end, 'end_time')
            }}
            items={durationItems}
            disabled={submitting}
          >
            <SelectTrigger
              className={cn('w-full', errors.end_time && errorRing)}
              aria-labelledby="event-duration-label"
              aria-invalid={!!errors.end_time}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(durationItems).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FieldError id="event-duration-error" message={errors.end_time} />
        </div>

        <div className="flex flex-col gap-2">
          <Label id="event-building-label">Building</Label>
          <Select
            value={values.buildingId}
            onValueChange={(v) => set('buildingId', v ?? NO_BUILDING, 'building_id')}
            items={buildingItems}
            disabled={submitting}
          >
            <SelectTrigger
              className={cn('w-full', errors.building_id && errorRing)}
              aria-labelledby="event-building-label"
              aria-invalid={!!errors.building_id}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(buildingItems).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {/* Picking a building puts the pin on it; the exact spot can be
              fine-tuned later with "Place a pin" on the map. */}
          <p className="text-sm text-muted-foreground">Puts the event's pin on that building.</p>
          <FieldError id="event-building-error" message={errors.building_id} />
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="event-location">Location details</Label>
          <Input
            id="event-location"
            value={values.locationText}
            onChange={(e) => set('locationText', e.target.value, 'location_text')}
            placeholder="e.g. Room 201, or the front steps"
            aria-invalid={!!errors.location_text}
            aria-describedby="event-location-error"
            className={cn(errors.location_text && errorRing)}
          />
          <FieldError id="event-location-error" message={errors.location_text} />
        </div>

        <p className="col-span-full -mt-2 text-sm text-muted-foreground">
          Times are in your timezone ({Intl.DateTimeFormat().resolvedOptions().timeZone}).
        </p>

        <Section tone="yellow">Details</Section>

        <div className="flex flex-col gap-2">
          <Label htmlFor="event-cost">Cost (CAD)</Label>
          <Input
            id="event-cost"
            type="number"
            inputMode="decimal"
            min={0}
            step="0.01"
            // A free event always has cost 0, so the field is off and empty.
            value={values.isFree ? '' : values.cost}
            disabled={values.isFree}
            placeholder={values.isFree ? 'Free' : '0.00'}
            onChange={(e) => set('cost', e.target.value, 'cost')}
            aria-invalid={!!errors.cost}
            aria-describedby="event-cost-error"
            className={cn(errors.cost && errorRing)}
          />
          <FieldError id="event-cost-error" message={errors.cost} />
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="event-bring">What to bring (optional)</Label>
          <Input
            id="event-bring"
            value={values.whatToBring}
            onChange={(e) => set('whatToBring', e.target.value)}
            placeholder="e.g. Student card, a laptop"
          />
        </div>

        <div className="col-span-full flex flex-col gap-3 sm:flex-row">
          <div className="flex-1">
            <ToggleRow
              id="event-free"
              title="Free event"
              hint="No cost to attend."
              tone="bg-brand-mint"
              checked={values.isFree}
              onChange={(checked) => {
                // Turning it off starts from an empty price, not a stale one.
                setValues((prev) => ({ ...prev, isFree: checked, cost: checked ? prev.cost : '' }))
                setErrors(({ cost: _cost, ...rest }) => {
                  void _cost
                  return rest
                })
              }}
            />
          </div>
          <div className="flex-1">
            <ToggleRow
              id="event-food"
              title="Free food"
              hint="Shown to students on the event page."
              tone="bg-brand-yellow"
              checked={values.freeFood}
              onChange={(checked) => set('freeFood', checked)}
            />
          </div>
        </div>

        <Section tone="lavender">Photo</Section>

        <div className="col-span-full flex flex-col gap-2">
          <Label id="event-poster-label">Event photo</Label>
          <div className="flex flex-wrap items-center gap-2">
            <ToggleGroup
              aria-labelledby="event-poster-label"
              value={[values.posterMode]}
              onValueChange={(v: string[]) => {
                // Clicking the selected pill would empty the group; keep one selected.
                if (v.length > 0) set('posterMode', v[0] as Values['posterMode'], 'poster_url')
              }}
            >
              <ToggleGroupItem value="auto">Auto image</ToggleGroupItem>
              <ToggleGroupItem value="upload">Upload photo</ToggleGroupItem>
              <ToggleGroupItem value="url">My own URL</ToggleGroupItem>
            </ToggleGroup>
            {values.posterMode === 'auto' && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => set('posterSalt', values.posterSalt + 1)}
              >
                <ShuffleIcon /> Shuffle
              </Button>
            )}
          </div>
          {values.posterMode === 'url' && (
            <>
              <Input
                id="event-poster"
                type="url"
                aria-label="Poster image URL"
                value={values.posterUrl}
                onChange={(e) => set('posterUrl', e.target.value, 'poster_url')}
                placeholder="https://... (leave empty for no photo)"
                aria-invalid={!!errors.poster_url}
                aria-describedby="event-poster-error"
                className={cn(errors.poster_url && errorRing)}
              />
              <FieldError id="event-poster-error" message={errors.poster_url} />
            </>
          )}
          {values.posterMode === 'upload' && (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={posterInput}
                  type="file"
                  accept={ACCEPTED_IMAGE_TYPES}
                  className="hidden"
                  onChange={(e) => {
                    pickPoster(e.target.files?.[0])
                    // Reset so picking the same file again still fires onChange.
                    e.target.value = ''
                  }}
                />
                <Button type="button" variant="secondary" size="sm" onClick={() => posterInput.current?.click()}>
                  <ImageUp aria-hidden="true" /> {posterFile ? 'Choose another' : 'Choose photo'}
                </Button>
                {posterFile && (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setCropping({ source: posterOriginal ?? posterFile, first: false })}
                    >
                      <Crop aria-hidden="true" /> Crop
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setPosterFile(null)
                        setPosterOriginal(null)
                      }}
                    >
                      <Trash2 aria-hidden="true" /> Remove
                    </Button>
                    <span className="min-w-0 truncate text-sm text-muted-foreground">{posterFile.name}</span>
                  </>
                )}
              </div>
              <FieldError id="event-poster-error" message={errors.poster_url} />
              <p className="text-sm text-muted-foreground">
                JPG, PNG, WebP or GIF, up to 5 MB. It's uploaded when you save the event.
              </p>
            </>
          )}
          {values.posterMode === 'auto' && (
            <p className="text-sm text-muted-foreground">
              A stock photo picked from the club and title. Shuffle for another, upload your own, or use a link.
            </p>
          )}
        </div>
      </div>

      {/* Footer strip (pink = events): status message left, buttons right. */}
      <div className="flex flex-col gap-3 border-t-2 border-foreground bg-brand-pink p-4 text-ink sm:flex-row sm:items-center sm:justify-between sm:px-7">
        <p
          role={firstError ? 'alert' : undefined}
          className="text-eyebrow"
        >
          {firstError ? `⚠ ${firstError}` : (alreadyPublished ? 'Changes show up everywhere right away' : 'Shows on the map + Events tab once published')}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="ghost" size="lg" disabled={submitting} onClick={cancel}>
            Cancel
          </Button>
          {alreadyPublished ? (
            <Button type="button" size="lg" disabled={submitting} onClick={() => void save(false)}>
              {submitting ? 'Saving...' : 'Save changes'} <span className="text-lg leading-none">↗</span>
            </Button>
          ) : (
            <>
              <Button type="button" variant="outline" size="lg" disabled={submitting} onClick={() => void save(false)}>
                {editing ? 'Save changes' : 'Save as draft'}
              </Button>
              <Button type="button" size="lg" disabled={submitting} onClick={() => void save(true)}>
                {submitting ? 'Saving...' : editing ? 'Save & publish' : 'Publish to map'}{' '}
                <span className="text-lg leading-none">↗</span>
              </Button>
            </>
          )}
        </div>
      </div>
    </form>

    <Dialog open={cropping !== null} onOpenChange={(open) => !open && setCropping(null)}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="text-display text-3xl">Crop event photo</DialogTitle>
          <DialogDescription>Drag to reposition, zoom to fit. Events show their photo wide (16:9).</DialogDescription>
        </DialogHeader>
        {cropping && (
          <ImageCropper
            source={cropping.source}
            aspect={POSTER_ASPECT}
            maxWidth={POSTER_MAX_WIDTH}
            // Right after picking, closing keeps the photo as it is.
            cancelLabel={cropping.first ? 'Use as is' : 'Cancel'}
            onCancel={() => setCropping(null)}
            onApply={(cropped) => {
              // The crop is a new file: it's what gets uploaded on Save.
              setPosterFile(cropped)
              setCropping(null)
            }}
          />
        )}
      </DialogContent>
    </Dialog>

    <AlertDialog open={confirmDiscard} onOpenChange={setConfirmDiscard}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Discard your changes?</AlertDialogTitle>
          <AlertDialogDescription>What you typed hasn't been saved. Leaving now throws it away.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep editing</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={() => {
              leavingRef.current = true
              navigate('/events/manage')
            }}
          >
            Discard
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>

    {/* Live preview: how the event will look to students. Sticky so it stays
        in view while the long form scrolls. */}
    <aside
      aria-label="Event preview"
      className="overflow-hidden rounded-xl border-2 border-foreground bg-card shadow-hard-lg xl:sticky xl:top-20"
    >
      <div className="flex items-center justify-between border-b-2 border-foreground bg-brand-lavender px-4 py-2.5 text-ink">
        <span className="text-eyebrow">Live preview</span>
        <Badge variant="yellow">{event?.status === 'published' ? 'Published' : 'Draft'}</Badge>
      </div>
      <div className="flex flex-col gap-4 p-4">
        <EventPoster src={posterUrl} title={values.title || 'this event'} />
        <div className="flex flex-wrap gap-1.5">
          <Badge variant={values.isFree ? 'mint' : 'default'}>{formatCost(previewCost, values.isFree)}</Badge>
          {values.freeFood && <Badge variant="mint">Free food</Badge>}
        </div>
        <div>
          <h2 className="text-display text-3xl leading-[0.95] text-pretty break-words">
            {values.title.trim() || 'Your event title'}
          </h2>
          <p className="mt-1.5 text-muted-foreground">Hosted by {clubName || 'your club'}</p>
        </div>
        <dl className="grid grid-cols-1 gap-3 border-t-2 border-foreground pt-3">
          <div>
            <dt className="text-eyebrow text-muted-foreground">When</dt>
            <dd className="font-semibold">{when ?? 'Pick a start and end time'}</dd>
          </div>
          <div>
            <dt className="text-eyebrow text-muted-foreground">Where</dt>
            <dd className="font-semibold break-words">{where || 'Add a building or location'}</dd>
          </div>
        </dl>
        {values.description.trim() && (
          <p className="line-clamp-3 text-sm leading-relaxed whitespace-pre-line">{values.description.trim()}</p>
        )}
      </div>
    </aside>
    </div>
  )
}
