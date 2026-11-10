// Owner: Mir Shabab Hasnat (S1). The caller's own reports, built as
// reference screen 03 "Incidents table" (docs/team-plan.md §6).
import { format } from 'date-fns'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BuildingLabel } from '@/components/building-label'
import { Page } from '@/components/page'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { fetchMyIncidents } from '../api'
import { MODERATION_BADGE, MODERATION_LABEL, SEVERITY_BADGE, SEVERITY_LABEL } from '../severity'
import type { MyIncident } from '../types'

const reportButton = (
  <Button render={<Link to="/incidents/report" />} nativeButton={false} className="justify-between gap-6">
    New report <span className="text-lg leading-none">↗</span>
  </Button>
)

export function MyReportsPage() {
  const [reports, setReports] = useState<MyIncident[] | null>(null)
  const [error, setError] = useState(false)

  // Bumped by Retry to re-run the fetch effect.
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    fetchMyIncidents().then(
      (result) => !cancelled && setReports(result),
      () => !cancelled && setError(true),
    )
    return () => {
      cancelled = true
    }
  }, [attempt])

  const retry = () => {
    setError(false)
    setReports(null)
    setAttempt((n) => n + 1)
  }

  return (
    <Page eyebrow="Incidents · your reports" title="My reports." actions={reportButton}>
      {error ? (
        <div className="flex flex-col items-start gap-3 rounded-xl border-2 border-foreground bg-card p-6 shadow-hard-lg">
          <p className="font-mono text-[12px] text-destructive uppercase">Couldn't load your reports</p>
          <Button variant="outline" size="sm" onClick={retry}>
            Retry
          </Button>
        </div>
      ) : reports !== null && reports.length === 0 ? (
        <div className="flex min-h-56 flex-col items-center justify-center gap-4 rounded-xl border-2 border-dashed border-foreground bg-[repeating-linear-gradient(135deg,var(--background)_0_10px,var(--muted)_10px_20px)] p-6 text-center">
          <div className="text-eyebrow">You haven't reported anything yet</div>
          {reportButton}
        </div>
      ) : (
        <Table>
          <TableHeader className="bg-brand-orange">
            <TableRow>
              <TableHead>Reference</TableHead>
              <TableHead>Issue</TableHead>
              <TableHead>Priority</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Occurred</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {reports === null
              ? [0, 1, 2].map((i) => (
                  <TableRow key={i}>
                    {[0, 1, 2, 3, 4, 5].map((j) => (
                      <TableCell key={j}>
                        <Skeleton className="h-5 w-full min-w-12" />
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              : reports.map((report) => (
                  <TableRow key={report.id}>
                    <TableCell className="font-mono text-[13px]">{report.reference}</TableCell>
                    <TableCell className="max-w-[360px] whitespace-normal">
                      <div className="font-bold">{report.category}</div>
                      <BuildingLabel
                        name={report.building_name}
                        fallback={report.location_text ?? report.description}
                        className="line-clamp-1 text-[13px] text-muted-foreground"
                      />
                    </TableCell>
                    <TableCell>
                      <Badge variant={SEVERITY_BADGE[report.severity]}>{SEVERITY_LABEL[report.severity]}</Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1.5">
                        <Badge variant={MODERATION_BADGE[report.moderation_status]}>
                          {MODERATION_LABEL[report.moderation_status]}
                        </Badge>
                        {report.is_anonymous && <Badge variant="outline">Anonymous</Badge>}
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-[13px]">
                      {format(new Date(report.occurred_at), 'EEE, MMM d · h:mm a')}
                    </TableCell>
                    <TableCell className="text-lg">
                      {report.moderation_status === 'approved' ? (
                        <Link to="/incidents/map" aria-label="View on heat map" className="hover:text-brand-magenta">
                          ↗
                        </Link>
                      ) : (
                        <span className="text-muted-foreground" aria-hidden>
                          ↗
                        </span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
          </TableBody>
        </Table>
      )}
    </Page>
  )
}
