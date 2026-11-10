// Owner: Mir Shabab Hasnat (S4). US-2.3A: total reports vs unique reporters
// for one building, under the heat map's active filters.
import { useEffect, useState } from 'react'
import { BuildingLabel } from '@/components/building-label'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import type { Building } from '@/types/building'
import { fetchBuildingSummary } from '../api'
import type { HeatmapQuery } from '../filters'
import type { BuildingIncidentSummary } from '../types'

type Loaded = { key: string; summary: BuildingIncidentSummary | null; error: boolean }

function plural(count: number, one: string, many: string) {
  return `${count} ${count === 1 ? one : many}`
}

type BuildingSummaryCardProps = {
  building: Building
  query: HeatmapQuery
  filtersActive: boolean
  onBack: () => void
}

export function BuildingSummaryCard({ building, query, filtersActive, onBack }: BuildingSummaryCardProps) {
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  // Bumped by Retry to re-run the fetch effect.
  const [attempt, setAttempt] = useState(0)

  // Re-fetches whenever the building or the filters change.
  const requestKey = `${building.id}|${JSON.stringify(query)}#${attempt}`
  useEffect(() => {
    let cancelled = false
    fetchBuildingSummary(building.id, query).then(
      (summary) => !cancelled && setLoaded({ key: requestKey, summary, error: false }),
      () => !cancelled && setLoaded({ key: requestKey, summary: null, error: true }),
    )
    return () => {
      cancelled = true
    }
  }, [building.id, query, requestKey])

  const current = loaded?.key === requestKey ? loaded : null
  const summary = current?.summary ?? null

  return (
    <div className="overflow-hidden rounded-xl border-2 border-foreground bg-card shadow-hard-lg">
      <div className="flex items-center justify-between gap-3 border-b-2 border-foreground bg-brand-lavender px-3 py-2 text-ink">
        <button type="button" onClick={onBack} className="font-mono text-[12px] uppercase hover:underline">
          ← All incidents
        </button>
        <span className="font-mono text-[12px] uppercase">Building{building.code && ` · ${building.code}`}</span>
      </div>

      <div className="flex flex-col gap-4 p-4">
        <h2>
          <BuildingLabel code={building.code} name={building.name} className="text-display text-[34px] leading-[0.95] [&_svg]:size-7" />
        </h2>

        {current === null ? (
          <div className="flex flex-col gap-2">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-5 w-3/4" />
          </div>
        ) : current.error || !summary ? (
          <div className="flex flex-col items-start gap-3">
            <p className="font-mono text-[12px] text-destructive uppercase">Couldn't load this building's reports</p>
            <Button variant="outline" size="sm" onClick={() => setAttempt((n) => n + 1)}>
              Retry
            </Button>
          </div>
        ) : summary.total_reports === 0 ? (
          <p className="rounded-lg border-2 border-dashed border-foreground p-4 text-center font-mono text-[12px] uppercase">
            No reports for this building with the current filters
          </p>
        ) : (
          <>
            <div className="grid grid-cols-2 overflow-hidden rounded-lg border-2 border-foreground text-ink">
              <div className="border-r-2 border-foreground bg-brand-orange px-3 py-2.5">
                <div className="font-display text-[40px] leading-none">{summary.total_reports}</div>
                <div className="mt-1 font-mono text-[11px] uppercase">Total reports</div>
              </div>
              <div className="bg-brand-lavender px-3 py-2.5">
                <div className="font-display text-[40px] leading-none">{summary.unique_reporters}</div>
                <div className="mt-1 font-mono text-[11px] uppercase">Unique reporters</div>
              </div>
            </div>
            <p className="text-lg font-bold" role="status">
              {plural(summary.total_reports, 'report', 'reports')} from{' '}
              {plural(summary.unique_reporters, 'unique reporter', 'unique reporters')}
            </p>
          </>
        )}

        <div className="flex flex-col gap-1 border-t border-line pt-3 text-sm text-muted-foreground">
          <p>Reporter identities are never shown.</p>
          <p>{filtersActive ? 'Counting approved reports that match the current filters.' : 'Counting all approved reports.'}</p>
        </div>
      </div>
    </div>
  )
}
