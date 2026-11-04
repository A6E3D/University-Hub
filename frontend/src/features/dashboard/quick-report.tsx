// Owner: Mir Shabab Hasnat. "Incident here" from the map dashboard: drag the
// orange pin, pick a category, say what happened, drop it. Goes through the
// same POST /incidents as the full form (US-2.1A), tagged report_type
// "quick", and waits for moderation like any other report.
import L from 'leaflet'
import { useEffect, useState } from 'react'
import { Marker } from 'react-leaflet'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { apiErrorMessage } from '@/features/events/format'
import { createIncident, fetchCategories } from '@/features/incidents/api'
import type { IncidentCategory } from '@/features/incidents/types'
import { cn } from '@/lib/utils'
import type { Building } from '@/types/building'
import { nearestBuilding } from './items'

const MIN_DESCRIPTION = 10 // same as the backend's IncidentCreate

const DRAFT_ICON = L.divIcon({
  className: 'uh-marker',
  html:
    '<div class="flex flex-col items-center">' +
    '<div class="grid size-10 place-items-center rounded-full border-[2.5px] border-ink bg-brand-orange font-display text-[22px] text-ink shadow-[3px_3px_0_var(--ink)]">!</div>' +
    '<div class="h-3 w-[3px] bg-ink"></div></div>',
  iconSize: [40, 52],
  iconAnchor: [20, 50],
})

/** The draggable pin on the map while a quick report is open. */
export function DraftPin({ position, onMove }: { position: [number, number]; onMove: (p: [number, number]) => void }) {
  return (
    <Marker
      position={position}
      draggable
      icon={DRAFT_ICON}
      zIndexOffset={1000}
      eventHandlers={{
        dragend: (e) => {
          const p = (e.target as L.Marker).getLatLng()
          onMove([p.lat, p.lng])
        },
      }}
    />
  )
}

type QuickReportProps = {
  position: [number, number]
  buildings: Building[]
  onCancel: () => void
  onSubmitted: () => void
}

export function QuickReport({ position, buildings, onCancel, onSubmitted }: QuickReportProps) {
  const [categories, setCategories] = useState<IncidentCategory[]>([])
  const [categoryId, setCategoryId] = useState<number | null>(null)
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let cancelled = false
    fetchCategories().then(
      (rows) => {
        if (cancelled) return
        setCategories(rows)
        setCategoryId((current) => current ?? rows[0]?.id ?? null)
      },
      () => !cancelled && setError("Couldn't load categories. Try the full report form."),
    )
    return () => {
      cancelled = true
    }
  }, [])

  const near = nearestBuilding(buildings, position)

  const submit = async () => {
    if (text.trim().length < MIN_DESCRIPTION) {
      setError(`Add a short description first (at least ${MIN_DESCRIPTION} characters)`)
      return
    }
    if (categoryId === null) return
    setSaving(true)
    try {
      const created = await createIncident({
        occurred_at: new Date().toISOString(),
        category_id: categoryId,
        severity: 'medium',
        description: text.trim(),
        latitude: position[0],
        longitude: position[1],
        building_id: near?.id ?? null,
        report_type: 'quick',
      })
      toast.success(`Report ${created.reference} sent`, {
        description: 'It shows on the map once a moderator approves it.',
      })
      onSubmitted()
    } catch (e) {
      setError(apiErrorMessage(e, "Couldn't send your report. Please try again."))
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <div className="flex items-center justify-between border-b-2 border-foreground bg-brand-orange py-2.5 pr-3.5 pl-[18px] text-ink">
        <span className="text-eyebrow font-medium">Quick report · incident</span>
        <button
          type="button"
          onClick={onCancel}
          aria-label="Cancel quick report"
          className="grid size-[26px] place-items-center rounded-[4px] border-2 border-ink bg-card text-sm leading-none text-foreground"
        >
          ×
        </button>
      </div>

      <div className="flex flex-col gap-4 p-[18px]">
        <h2 className="text-display text-[40px] leading-[.95]">Incident here.</h2>

        <div className="flex items-center gap-3 rounded-md border-2 border-foreground bg-background px-3 py-2.5">
          <span className="size-[22px] shrink-0 rounded-full border-2 border-ink bg-brand-orange" />
          <div className="min-w-0 flex-1">
            <div className="truncate text-[15px] font-bold">{near ? `Near ${near.name}` : 'On campus'}</div>
            <div className="text-eyebrow text-[11px]">Drag the pin to adjust</div>
          </div>
        </div>

        <div>
          <div className="text-eyebrow mb-2 text-[11px]">What kind?</div>
          <div className="flex flex-wrap gap-1.5">
            {categories.map((c) => (
              <button
                key={c.id}
                type="button"
                aria-pressed={c.id === categoryId}
                onClick={() => setCategoryId(c.id)}
                className={cn(
                  'rounded-full border-2 border-foreground px-3 py-1.5 text-sm font-medium',
                  c.id === categoryId ? 'bg-foreground text-background' : 'bg-card hover:bg-accent',
                )}
              >
                {c.name}
              </button>
            ))}
          </div>
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="text-eyebrow text-[11px]">What happened?</span>
          <Input
            value={text}
            onChange={(e) => {
              setText(e.target.value)
              setError(null)
            }}
            onKeyDown={(e) => e.key === 'Enter' && void submit()}
            placeholder="e.g. Broken window by the stairs"
            maxLength={2000}
            aria-invalid={error ? true : undefined}
          />
        </label>

        {error && <p className="font-mono text-xs text-destructive uppercase">{error}</p>}

        <Button onClick={() => void submit()} disabled={saving || categoryId === null} className="w-full justify-between">
          {saving ? 'Sending…' : 'Drop incident'} <span className="text-lg leading-none">↗</span>
        </Button>
        <Link to="/incidents/report" className="self-start text-[15px]">
          Need more detail? Use the full report form
        </Link>
      </div>
    </>
  )
}
