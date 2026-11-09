// Owner: Mir Shabab Hasnat. Admin -> Incidents -> Track status: every approved
// report with a Submitted / In progress / Resolved control per row.
import { format } from 'date-fns'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { fetchApprovedIncidents, setIncidentStatus } from '@/features/incidents/api'
import { RESOLUTION_STEPS, SEVERITY_BADGE, SEVERITY_LABEL } from '@/features/incidents/severity'
import type { AdminIncident, ResolutionStatus } from '@/features/incidents/types'
import { cn } from '@/lib/utils'

const PRESSED: Record<ResolutionStatus, string> = {
  submitted: 'bg-brand-yellow text-ink',
  in_progress: 'bg-brand-orange text-ink',
  resolved: 'bg-brand-mint text-ink',
}

export function IncidentStatusTable() {
  const [reports, setReports] = useState<AdminIncident[] | null>(null)
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [busy, setBusy] = useState<Set<number>>(new Set())
  const [showResolved, setShowResolved] = useState(false)

  useEffect(() => {
    let cancelled = false
    fetchApprovedIncidents().then(
      (rows) => !cancelled && setReports(rows),
      () => !cancelled && setError(true),
    )
    return () => {
      cancelled = true
    }
  }, [attempt])

  const update = async (report: AdminIncident, next: ResolutionStatus) => {
    if (report.resolution_status === next) return
    const patch = (status: ResolutionStatus) =>
      setReports((rows) => rows?.map((r) => (r.id === report.id ? { ...r, resolution_status: status } : r)) ?? null)
    patch(next) // optimistic
    setBusy((s) => new Set(s).add(report.id))
    try {
      await setIncidentStatus(report.id, next)
      toast.success(`${report.reference} marked ${RESOLUTION_STEPS.find((s) => s.value === next)?.label.toLowerCase()}`)
    } catch {
      patch(report.resolution_status)
      toast.error(`Couldn't update ${report.reference}. Please try again.`)
    } finally {
      setBusy((s) => {
        const copy = new Set(s)
        copy.delete(report.id)
        return copy
      })
    }
  }

  if (error) {
    return (
      <div className="flex flex-col items-start gap-3 rounded-xl border-2 border-foreground bg-card p-6 shadow-hard-lg">
        <p className="font-mono text-[12px] text-destructive uppercase">Couldn't load reports</p>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setError(false)
            setReports(null)
            setAttempt((n) => n + 1)
          }}
        >
          Retry
        </Button>
      </div>
    )
  }

  const rows = reports?.filter((r) => showResolved || r.resolution_status !== 'resolved') ?? null

  return (
    <div className="flex flex-col gap-3">
      <label className="flex items-center gap-2 self-end text-sm">
        <input type="checkbox" checked={showResolved} onChange={(e) => setShowResolved(e.target.checked)} />
        Show resolved
      </label>
      <Table>
        <TableHeader className="bg-brand-orange">
          <TableRow>
            <TableHead>Reference</TableHead>
            <TableHead>Category</TableHead>
            <TableHead className="hidden md:table-cell">Where</TableHead>
            <TableHead>Priority</TableHead>
            <TableHead className="hidden sm:table-cell">Occurred</TableHead>
            <TableHead className="text-right">Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows === null
            ? [0, 1, 2].map((i) => (
                <TableRow key={i}>
                  {[0, 1, 2, 3, 4, 5].map((j) => (
                    <TableCell key={j}>
                      <Skeleton className="h-5 w-full min-w-12" />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            : rows.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="font-mono text-[13px]">{r.reference}</TableCell>
                  <TableCell className="font-bold">{r.category}</TableCell>
                  <TableCell className="hidden max-w-56 truncate md:table-cell">
                    {[r.building_name, r.location_text].filter(Boolean).join(' · ') || 'Pin only'}
                  </TableCell>
                  <TableCell>
                    <Badge variant={SEVERITY_BADGE[r.severity]}>{SEVERITY_LABEL[r.severity]}</Badge>
                  </TableCell>
                  <TableCell className="hidden font-mono text-[13px] sm:table-cell">
                    {format(new Date(r.occurred_at), 'MMM d')}
                  </TableCell>
                  <TableCell className="text-right">
                    <div
                      role="radiogroup"
                      aria-label={`Status of ${r.reference}`}
                      className="inline-flex overflow-hidden rounded-md border-2 border-foreground"
                    >
                      {RESOLUTION_STEPS.map((step, i) => {
                        const on = r.resolution_status === step.value
                        return (
                          <button
                            key={step.value}
                            type="button"
                            role="radio"
                            aria-checked={on}
                            disabled={busy.has(r.id)}
                            onClick={() => void update(r, step.value)}
                            className={cn(
                              'px-2 py-1 font-mono text-[10px] whitespace-nowrap uppercase',
                              i > 0 && 'border-l-2 border-foreground',
                              on ? PRESSED[step.value] : 'bg-card hover:bg-accent',
                            )}
                          >
                            {step.label}
                          </button>
                        )
                      })}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
        </TableBody>
      </Table>
      {rows !== null && rows.length === 0 && (
        <p className="text-eyebrow p-2">{showResolved ? 'No approved reports yet' : 'Nothing open - every report is resolved'}</p>
      )}
    </div>
  )
}
