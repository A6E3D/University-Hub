// Owner: Borhan Uddin (B4).
import { useCallback, useState, type FormEvent } from 'react'
import { format, parseISO } from 'date-fns'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { BuildingLabel } from '@/components/building-label'
import { Page } from '@/components/page'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { fetchBuildings } from '@/features/incidents/api'
import type { Building } from '@/types/building'
import { apiErrorMessage } from '@/features/events/format'
import { getEvent, updateEvent, type EventWriteBody } from '@/features/events/api'
import type { EventDetail } from '@/features/events/types'
import { useCurrentTime } from '@/features/events/use-current-time'
import { useRequest } from '@/features/events/use-request'

type EditData = { event: EventDetail; buildings: Building[] }

function localDateTime(value: string) {
  return format(parseISO(value), "yyyy-MM-dd'T'HH:mm")
}

function LoadingEditPage() {
  return (
    <Page title="Edit event." eyebrow="Events · management">
      <div className="flex flex-col gap-4" aria-busy="true">
        <Skeleton className="h-12 w-2/3" />
        <Skeleton className="h-64 w-full" />
      </div>
    </Page>
  )
}

export function EditEventPage() {
  const { id } = useParams()
  const eventId = /^\d+$/.test(id ?? '') ? Number(id) : null
  const now = useCurrentTime()
  const load = useCallback(async (): Promise<EditData> => {
    if (eventId === null) throw new Error('Invalid event ID')
    const event = await getEvent(eventId)
    if (!event.can_manage || Date.parse(event.end_time) <= Date.now()) {
      return { event, buildings: [] }
    }
    return { event, buildings: await fetchBuildings() }
  }, [eventId])
  const { state, retry } = useRequest(`edit-event:${id}`, load)

  if (state.status === 'loading') return <LoadingEditPage />

  if (state.status === 'error') {
    return (
      <Page title="Couldn't load this event." eyebrow="Events · management">
        <div role="alert" className="flex flex-col items-start gap-3 rounded-xl border-2 border-foreground bg-card p-6">
          <p>{apiErrorMessage(state.error, 'Check the event link and your connection, then try again.')}</p>
          <div className="flex gap-2">
            <Button variant="outline" onClick={retry}>Retry</Button>
            <Button variant="outline" render={<Link to="/events" />}>All events</Button>
          </div>
        </div>
      </Page>
    )
  }

  const { event, buildings } = state.data
  if (!event.can_manage) {
    return (
      <Page title="You can’t edit this event." eyebrow="Events · management">
        <div role="alert" className="rounded-xl border-2 border-foreground bg-card p-6">
          <p>Only an organizer who manages this club can edit its events.</p>
          <Button className="mt-4" variant="outline" render={<Link to={`/events/${event.id}`} />}>
            Back to event
          </Button>
        </div>
      </Page>
    )
  }

  if (Date.parse(event.end_time) <= now) {
    return (
      <Page title="This event has ended." eyebrow="Events · management">
        <div role="alert" className="rounded-xl border-2 border-foreground bg-brand-yellow p-6 text-ink">
          <p className="text-eyebrow">Ended events can’t be edited.</p>
          <Button className="mt-4" variant="outline" render={<Link to={`/events/${event.id}`} />}>
            Back to event
          </Button>
        </div>
      </Page>
    )
  }

  return (
    <Page title="Edit event." eyebrow="Events · management">
      <EditEventForm event={event} buildings={buildings} />
    </Page>
  )
}

function EditEventForm({ event, buildings }: EditData) {
  const navigate = useNavigate()
  const [title, setTitle] = useState(event.title)
  const [description, setDescription] = useState(event.description)
  const [startTime, setStartTime] = useState(() => localDateTime(event.start_time))
  const [endTime, setEndTime] = useState(() => localDateTime(event.end_time))
  const [cost, setCost] = useState(String(event.cost))
  const [posterUrl, setPosterUrl] = useState(event.poster_url ?? '')
  const [freeFood, setFreeFood] = useState(event.free_food)
  const [whatToBring, setWhatToBring] = useState(event.what_to_bring ?? '')
  const [locationText, setLocationText] = useState(event.location_text)
  const [buildingId, setBuildingId] = useState(event.building_id?.toString() ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const selectedBuilding = buildings.find((building) => building.id === Number(buildingId))

  const submit = async (formEvent: FormEvent<HTMLFormElement>) => {
    formEvent.preventDefault()
    if (saving) return
    setError(null)
    const start = new Date(startTime)
    const end = new Date(endTime)
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
      setError('The end time must be after the start time.')
      return
    }
    setSaving(true)
    const body: EventWriteBody = {
      club_id: event.club.id,
      title: title.trim(),
      description: description.trim(),
      start_time: start.toISOString(),
      end_time: end.toISOString(),
      cost: Number(cost),
      poster_url: posterUrl.trim() || null,
      free_food: freeFood,
      what_to_bring: whatToBring.trim() || null,
      location_text: locationText.trim(),
      building_id: buildingId ? Number(buildingId) : null,
    }
    try {
      await updateEvent(event.id, body)
      toast.success('Event updated.')
      navigate(`/events/${event.id}`)
    } catch (requestError: unknown) {
      setError(apiErrorMessage(requestError, 'Couldn’t save your changes.'))
    } finally {
      setSaving(false)
    }
  }

  const fieldClass =
    'w-full rounded-sm border-2 border-foreground bg-background px-3.5 py-2 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring'

  return (
    <form onSubmit={submit} className="mx-auto flex w-full max-w-3xl flex-col gap-5 rounded-xl border-2 border-foreground bg-card p-5 shadow-hard-lg">
      {error && <p role="alert" className="rounded-md border-2 border-foreground bg-brand-red p-3 text-ink">{error}</p>}

      <label className="flex flex-col gap-1.5 font-mono text-xs uppercase">
        Event name
        <Input required maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} />
      </label>

      <label className="flex flex-col gap-1.5 font-mono text-xs uppercase">
        Description
        <textarea required rows={5} value={description} onChange={(e) => setDescription(e.target.value)} className={fieldClass} />
      </label>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 font-mono text-xs uppercase">
          Starts
          <Input required type="datetime-local" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
        </label>
        <label className="flex flex-col gap-1.5 font-mono text-xs uppercase">
          Ends
          <Input required type="datetime-local" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
        </label>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 font-mono text-xs uppercase">
          Building
          <select value={buildingId} onChange={(e) => setBuildingId(e.target.value)} className={fieldClass}>
            <option value="">No building selected</option>
            {buildings.map((building) => (
              <option key={building.id} value={building.id}>{building.name}</option>
            ))}
          </select>
          {selectedBuilding && (
            <BuildingLabel code={selectedBuilding.code} name={selectedBuilding.name} className="normal-case" />
          )}
        </label>
        <label className="flex flex-col gap-1.5 font-mono text-xs uppercase">
          Room or location details
          <Input required value={locationText} onChange={(e) => setLocationText(e.target.value)} />
        </label>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 font-mono text-xs uppercase">
          Cost
          <Input required type="number" min="0" step="0.01" value={cost} onChange={(e) => setCost(e.target.value)} />
        </label>
        <label className="flex flex-col gap-1.5 font-mono text-xs uppercase">
          Poster URL
          <Input type="url" value={posterUrl} onChange={(e) => setPosterUrl(e.target.value)} />
        </label>
      </div>

      <label className="flex flex-col gap-1.5 font-mono text-xs uppercase">
        What to bring
        <Input value={whatToBring} onChange={(e) => setWhatToBring(e.target.value)} />
      </label>

      <label className="flex items-center gap-2 font-mono text-xs uppercase">
        <input type="checkbox" checked={freeFood} onChange={(e) => setFreeFood(e.target.checked)} />
        Free food provided
      </label>

      <div className="flex flex-wrap justify-end gap-2 border-t-2 border-foreground pt-4">
        <Button type="button" variant="outline" disabled={saving} onClick={() => navigate(`/events/${event.id}`)}>
          Cancel
        </Button>
        <Button type="submit" disabled={saving}>
          {saving ? 'Saving…' : 'Save changes'}
        </Button>
      </div>
    </form>
  )
}
