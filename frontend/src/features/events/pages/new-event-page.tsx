// Owner: Mir Shabab Hasnat. /events/new - any student says "something's
// happening here": no club, published straight away, pinned at the spot they
// pick on the map (their current location until they pick one).
//
// Club executives creating an event for their club use the full form at
// /events/new/club (NewClubEventPage) instead.
import { type FormEvent, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { format } from 'date-fns'
import { toast } from 'sonner'
import axios from 'axios'
import { LocateFixedIcon } from 'lucide-react'
import { FieldError, FieldFooter, Section } from '@/components/form-parts'
import { Page } from '@/components/page'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { useCurrentLocation } from '@/features/dashboard/use-current-location'
import { createStudentEvent } from '@/features/events/api'
import { EventSpotPicker, type Spot } from '@/features/events/components/event-spot-picker'
import { apiErrorMessage } from '@/features/events/format'
import { useRequest } from '@/features/events/use-request'
import { listBuildings } from '@/features/map/pin-placement/api'
import { CAMPUS_CENTER, isOnCampus } from '@/lib/campus'
import { cn } from '@/lib/utils'

const LOCAL_INPUT_FORMAT = "yyyy-MM-dd'T'HH:mm"
// Same grace as the backend (START_TIME_GRACE): "now" stays valid for a bit.
const START_GRACE_MS = 5 * 60 * 1000
const TITLE_MAX = 100
const DESCRIPTION_MAX = 1000
const NO_BUILDING = 'none'
const DURATIONS: Record<string, string> = {
  '30': '30 minutes',
  '60': '1 hour',
  '120': '2 hours',
  '180': '3 hours',
  '240': '4 hours',
}
const errorRing = 'border-destructive ring-3 ring-destructive/20'

/** Where the pin came from - decides what moves it next. A spot the student
 * placed by hand is never overridden by their location or a building. */
type PinSource = 'location' | 'building' | 'manual'

type Errors = Record<string, string>

function serverFieldErrors(error: unknown): Errors {
  if (!axios.isAxiosError(error) || error.response?.status !== 422) return {}
  const detail: unknown = error.response.data?.detail
  if (!Array.isArray(detail)) return {}
  const out: Errors = {}
  for (const item of detail as { loc?: unknown[]; msg?: string }[]) {
    const field = item.loc?.[1]
    if (typeof field === 'string' && item.msg) out[field === 'latitude' || field === 'longitude' ? 'spot' : field] ??= item.msg
  }
  return out
}

export function NewEventPage() {
  const navigate = useNavigate()
  const location = useCurrentLocation()
  // Buildings only fill the optional dropdown: if they fail to load the form
  // still works, just without it.
  const buildingsReq = useRequest('student-event-buildings', listBuildings)
  const buildings = buildingsReq.state.status === 'success' ? buildingsReq.state.data : []

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [start, setStart] = useState(() => format(new Date(), LOCAL_INPUT_FORMAT))
  const [duration, setDuration] = useState('60')
  const [buildingId, setBuildingId] = useState(NO_BUILDING)
  const [locationText, setLocationText] = useState('')
  const [manualSpot, setManualSpot] = useState<Spot | null>(null)
  const [source, setSource] = useState<PinSource>('location')
  const [errors, setErrors] = useState<Errors>({})
  const [submitting, setSubmitting] = useState(false)

  const building = buildings.find((b) => String(b.id) === buildingId)
  const here = location.position && isOnCampus(location.position) ? location.position : null

  // The pin, derived: a hand-placed spot wins, then the picked building, then
  // the student's current location, then the middle of campus as a last resort.
  const spot: Spot =
    source === 'manual' && manualSpot
      ? manualSpot
      : source === 'building' && building
        ? [building.latitude, building.longitude]
        : (here ?? [CAMPUS_CENTER[0], CAMPUS_CENTER[1]])

  const status =
    source === 'manual'
      ? 'Pinned where you chose · drag to adjust'
      : source === 'building' && building
        ? `On ${building.name} · click the map for an exact spot`
        : here
          ? 'At your current location · click the map to move it'
          : location.status === 'locating'
            ? 'Finding your location…'
            : location.position
              ? "You're off campus · click the map to place it"
              : "Couldn't get your location · click the map to place it"

  const clear = (...keys: string[]) =>
    setErrors((prev) => Object.fromEntries(Object.entries(prev).filter(([k]) => !keys.includes(k))))

  const pick = (next: Spot) => {
    setManualSpot(next)
    setSource('manual')
    clear('spot')
  }

  const changeBuilding = (next: string) => {
    setBuildingId(next)
    clear('building_id')
    // A spot placed by hand stays put; otherwise the pin follows the building
    // (and goes back to the student's location when it's cleared).
    if (source !== 'manual') setSource(next === NO_BUILDING ? 'location' : 'building')
  }

  const goToMyLocation = () => {
    setManualSpot(null)
    setSource('location')
    clear('spot')
  }

  const validate = (): Errors => {
    const found: Errors = {}
    if (!title.trim()) found.title = 'Give it a title'
    if (!description.trim()) found.description = "Say what's going on"
    const startDate = new Date(start)
    if (!start || Number.isNaN(startDate.getTime())) found.start_time = 'Pick a start date and time'
    else if (startDate.getTime() < Date.now() - START_GRACE_MS) found.start_time = "Start time can't be in the past"
    if (!isOnCampus(spot)) found.spot = 'Pick a spot on campus'
    return found
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (submitting) return
    const found = validate()
    setErrors(found)
    if (Object.keys(found).length > 0) {
      toast.error('Fix the highlighted fields and try again')
      return
    }

    const startDate = new Date(start)
    setSubmitting(true)
    try {
      const saved = await createStudentEvent({
        title: title.trim(),
        description: description.trim(),
        start_time: startDate.toISOString(),
        end_time: new Date(startDate.getTime() + Number(duration) * 60_000).toISOString(),
        latitude: spot[0],
        longitude: spot[1],
        building_id: building ? building.id : null,
        location_text: locationText.trim() || null,
      })
      toast.success("Posted - it's on the map")
      navigate(`/events/${saved.id}`)
    } catch (error) {
      const mapped = serverFieldErrors(error)
      setErrors(mapped)
      toast.error(
        Object.keys(mapped).length > 0
          ? 'Fix the highlighted fields and try again'
          : apiErrorMessage(error, "Couldn't post the event. Try again."),
      )
    } finally {
      setSubmitting(false)
    }
  }

  const buildingItems: Record<string, string> = {
    [NO_BUILDING]: 'No building',
    ...Object.fromEntries(buildings.map((b) => [String(b.id), b.code ? `${b.name} (${b.code})` : b.name])),
  }
  const firstError = Object.values(errors)[0]

  return (
    <Page eyebrow="Events · post an event" title="Something happening?">
      <form
        noValidate
        onSubmit={submit}
        className="w-full max-w-4xl overflow-hidden rounded-xl border-2 border-foreground bg-card shadow-hard-lg"
      >
        <div className="flex items-center justify-between border-b-2 border-foreground bg-brand-pink px-5 py-2.5 text-eyebrow text-ink sm:px-7">
          <span>New event</span>
          <span>No club needed</span>
        </div>

        <div className="grid grid-cols-1 gap-x-5 gap-y-4 p-5 sm:grid-cols-2 sm:p-7">
          <Section tone="pink">What</Section>

          <div className="col-span-full flex flex-col gap-2">
            <Label htmlFor="student-event-title">Title</Label>
            <Input
              id="student-event-title"
              maxLength={TITLE_MAX}
              value={title}
              onChange={(e) => {
                setTitle(e.target.value)
                clear('title')
              }}
              placeholder="e.g. Pickup frisbee on the Bowl"
              aria-invalid={!!errors.title}
              aria-describedby="student-event-title-error"
              className={cn(errors.title && errorRing)}
            />
            <FieldFooter id="student-event-title-error" error={errors.title} length={title.length} max={TITLE_MAX} />
          </div>

          <div className="col-span-full flex flex-col gap-2">
            <Label htmlFor="student-event-description">Description</Label>
            <Textarea
              id="student-event-description"
              maxLength={DESCRIPTION_MAX}
              rows={3}
              value={description}
              onChange={(e) => {
                setDescription(e.target.value)
                clear('description')
              }}
              placeholder="What's going on, and who can join?"
              aria-invalid={!!errors.description}
              aria-describedby="student-event-description-error"
              className={cn(errors.description && errorRing)}
            />
            <FieldFooter
              id="student-event-description-error"
              error={errors.description}
              length={description.length}
              max={DESCRIPTION_MAX}
            />
          </div>

          <Section tone="mint">When</Section>

          <div className="flex flex-col gap-2">
            <Label htmlFor="student-event-start">Starts</Label>
            <Input
              id="student-event-start"
              type="datetime-local"
              value={start}
              onChange={(e) => {
                setStart(e.target.value)
                clear('start_time', 'end_time')
              }}
              aria-invalid={!!errors.start_time}
              aria-describedby="student-event-start-error"
              className={cn(errors.start_time && errorRing)}
            />
            <FieldError id="student-event-start-error" message={errors.start_time} />
          </div>

          <div className="flex flex-col gap-2">
            <Label id="student-event-duration-label">Duration</Label>
            <Select value={duration} onValueChange={(v) => v && setDuration(v)} items={DURATIONS} disabled={submitting}>
              <SelectTrigger className="w-full" aria-labelledby="student-event-duration-label">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(DURATIONS).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldError id="student-event-duration-error" message={errors.end_time} />
          </div>

          <Section tone="yellow">Where</Section>

          <div className="flex flex-col gap-2">
            <Label id="student-event-building-label">Building (optional)</Label>
            <Select value={buildingId} onValueChange={(v) => changeBuilding(v ?? NO_BUILDING)} items={buildingItems} disabled={submitting}>
              <SelectTrigger
                className={cn('w-full', errors.building_id && errorRing)}
                aria-labelledby="student-event-building-label"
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
            <FieldError id="student-event-building-error" message={errors.building_id} />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="student-event-location">Location details (optional)</Label>
            <Input
              id="student-event-location"
              value={locationText}
              onChange={(e) => {
                setLocationText(e.target.value)
                clear('location_text')
              }}
              placeholder="e.g. Room 201, or by the fountain"
            />
            <FieldError id="student-event-location-error" message={errors.location_text} />
          </div>

          <div className="col-span-full flex flex-col gap-2">
            <Label>Spot on the map</Label>
            <EventSpotPicker
              spot={spot}
              onPick={pick}
              follow={source !== 'manual'}
              status={status}
              invalid={!!errors.spot}
              action={
                source !== 'location' && here ? (
                  <Button type="button" variant="outline" size="sm" onClick={goToMyLocation}>
                    <LocateFixedIcon /> Use my location
                  </Button>
                ) : undefined
              }
            />
            <FieldError id="student-event-spot-error" message={errors.spot} />
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t-2 border-foreground bg-brand-pink p-4 text-ink sm:flex-row sm:items-center sm:justify-between sm:px-7">
          <p role={firstError ? 'alert' : undefined} className="text-eyebrow">
            {firstError ? `⚠ ${firstError}` : 'Shows on the map + Events tab right away'}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="ghost" size="lg" disabled={submitting} onClick={() => navigate(-1)}>
              Cancel
            </Button>
            <Button type="submit" size="lg" disabled={submitting}>
              {submitting ? 'Posting...' : 'Post to map'} <span className="text-lg leading-none">↗</span>
            </Button>
          </div>
        </div>
      </form>
    </Page>
  )
}
