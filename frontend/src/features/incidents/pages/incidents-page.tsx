// Owner: Mir Shabab Hasnat. The community incidents table (Claude Design
// "University Hub", screen 03 Incidents table): every approved report with
// Open / High priority / Resolved / All tabs. A row opens it on the map.
import { format, formatDistanceToNowStrict, isToday, parseISO } from 'date-fns'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BuildingLabel } from '@/components/building-label'
import { Page } from '@/components/page'
import { buttonVariants } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import { fetchIncidents } from '../api'
import { RESOLUTION_STEPS, SEVERITY_LABEL } from '../severity'
import type { IncidentListItem } from '../types'

type Tab = 'open' | 'high' | 'resolved' | 'all'

const TABS: { value: Tab; label: string; test: (i: IncidentListItem) => boolean }[] = [
  { value: 'open', label: 'Open', test: (i) => i.resolution_status !== 'resolved' },
  { value: 'high', label: 'High priority', test: (i) => i.severity === 'high' && i.resolution_status !== 'resolved' },
  { value: 'resolved', label: 'Resolved', test: (i) => i.resolution_status === 'resolved' },
  { value: 'all', label: 'All', test: () => true },
]

const PRIORITY_BG = { low: 'bg-brand-mint', medium: 'bg-brand-yellow', high: 'bg-brand-red' } as const

const GRID =
  'grid grid-cols-[84px_minmax(0,2.2fr)_minmax(0,1.1fr)_minmax(0,1.6fr)_96px_150px_110px_70px_24px] items-center gap-3.5 px-[18px]'

function reportedLabel(iso: string): string {
  const date = parseISO(iso)
  return isToday(date) ? `${formatDistanceToNowStrict(date)} ago` : format(date, 'MMM d')
}

function StatusCell({ status }: { status: IncidentListItem['resolution_status'] }) {
  const step = RESOLUTION_STEPS.findIndex((s) => s.value === status)
  const resolved = status === 'resolved'
  return (
    <div className="flex items-center gap-2">
      <div className="flex gap-0.5">
        {RESOLUTION_STEPS.map((s, i) => (
          <span
            key={s.value}
            className={cn(
              'h-3.5 w-[7px] rounded-[2px] border-[1.5px] border-foreground',
              i <= step ? (resolved ? 'bg-brand-mint' : 'bg-foreground') : 'bg-card',
            )}
          />
        ))}
      </div>
      <span className="text-[13px] font-semibold whitespace-nowrap">{RESOLUTION_STEPS[step]?.label ?? status}</span>
    </div>
  )
}

export function IncidentsPage() {
  const navigate = useNavigate()
  const [incidents, setIncidents] = useState<IncidentListItem[] | null>(null)
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [tab, setTab] = useState<Tab>('open')

  useEffect(() => {
    let cancelled = false
    fetchIncidents().then(
      (rows) => {
        if (cancelled) return
        setIncidents(rows)
        setError(false)
      },
      () => !cancelled && setError(true),
    )
    return () => {
      cancelled = true
    }
  }, [attempt])

  const rows = incidents?.filter(TABS.find((t) => t.value === tab)!.test) ?? []

  return (
    <Page
      eyebrow="Incidents · reported by the campus community"
      title="Spot it. Report it. Track it."
      actions={
        <>
          <Link to="/incidents/mine" className={buttonVariants({ variant: 'outline' })}>
            My reports
          </Link>
          <Link to="/incidents/report" className={buttonVariants()}>
            Report incident <span className="text-base leading-none">↗</span>
          </Link>
        </>
      }
    >
      <div className="flex flex-wrap gap-1.5">
        {TABS.map((t) => {
          const active = t.value === tab
          return (
            <button
              key={t.value}
              type="button"
              aria-pressed={active}
              onClick={() => setTab(t.value)}
              className={cn(
                'rounded-full border-2 border-foreground px-4 py-1.5 text-[15px] font-medium',
                active ? 'bg-foreground text-background' : 'bg-card hover:bg-accent',
              )}
            >
              {t.label}{' '}
              <span className="font-mono text-[11px]">{incidents ? incidents.filter(t.test).length : ''}</span>
            </button>
          )
        })}
      </div>

      <div className="overflow-x-auto rounded-lg border-2 border-foreground bg-card shadow-hard-lg">
        <div className="min-w-[1000px]">
          <div
            className={cn(
              GRID,
              'border-b-2 border-foreground bg-brand-orange py-3 font-mono text-[11px] tracking-[.04em] text-ink uppercase',
            )}
          >
            <div>ID</div>
            <div>Issue</div>
            <div>Category</div>
            <div>Location</div>
            <div>Priority</div>
            <div>Status</div>
            <div>Reported</div>
            <div className="text-right">Reports</div>
            <div />
          </div>

          {!incidents && !error && (
            <div className="flex flex-col gap-2 p-[18px]">
              {[0, 1, 2, 3, 4].map((n) => (
                <Skeleton key={n} className="h-9 w-full" />
              ))}
            </div>
          )}

          {error && (
            <div className="flex items-center gap-3 p-[18px]">
              <span className="text-eyebrow text-destructive">Couldn't load incidents</span>
              <button type="button" className="text-[15px] underline" onClick={() => setAttempt((n) => n + 1)}>
                Try again
              </button>
            </div>
          )}

          {rows.map((incident) => (
            <button
              key={incident.id}
              type="button"
              onClick={() => navigate(`/dashboard?incident=${incident.id}`)}
              className={cn(GRID, 'w-full border-b border-line py-3.5 text-left hover:bg-accent')}
            >
              <div className="font-mono text-xs">{incident.reference}</div>
              <div className="truncate text-[15px] font-bold">{incident.description}</div>
              <div className="text-sm">{incident.category}</div>
              <BuildingLabel
                name={incident.building_name}
                fallback={incident.location_text ?? 'On campus'}
                className="truncate text-sm"
              />
              <div>
                <span
                  className={cn(
                    'rounded-full border-[1.5px] border-ink px-2 py-0.5 font-mono text-[10px] text-ink uppercase',
                    PRIORITY_BG[incident.severity],
                  )}
                >
                  {SEVERITY_LABEL[incident.severity]}
                </span>
              </div>
              <StatusCell status={incident.resolution_status} />
              <div className="font-mono text-xs uppercase">{reportedLabel(incident.occurred_at)}</div>
              <div className="text-display text-right text-[22px]">{incident.reports}</div>
              <div className="text-right text-lg">↗</div>
            </button>
          ))}

          {incidents && rows.length === 0 && <p className="text-eyebrow p-[18px]">No incidents match</p>}
        </div>
      </div>
    </Page>
  )
}
