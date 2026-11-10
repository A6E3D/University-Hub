// Owner: Mir Shabab Hasnat (S3). Admin -> Incidents: moderate pending reports
// (approve so they show on the map, or delete) and track approved ones'
// status (submitted -> in progress -> resolved).
import { format } from 'date-fns'
import { useEffect, useState } from 'react'
import { Marker } from 'react-leaflet'
import { toast } from 'sonner'
import { BuildingLabel } from '@/components/building-label'
import { CampusMap } from '@/components/map/campus-map'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { approveIncident, deleteIncident, fetchPendingIncidents } from '@/features/incidents/api'
import { OPEN_ICON } from '@/features/incidents/components/pin-icons'
import { SEVERITY_BADGE, SEVERITY_LABEL } from '@/features/incidents/severity'
import type { AdminIncident } from '@/features/incidents/types'
import { cn } from '@/lib/utils'
import { IncidentStatusTable } from './incident-status-table'

function formatWhen(iso: string) {
  return format(new Date(iso), 'MMM d, yyyy · h:mm a')
}

type View = 'pending' | 'status'

const VIEWS: { value: View; label: string }[] = [
  { value: 'pending', label: 'Pending review' },
  { value: 'status', label: 'Track status' },
]

export function IncidentsTab() {
  const [view, setView] = useState<View>('pending')
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-1.5">
        {VIEWS.map((v) => (
          <button
            key={v.value}
            type="button"
            aria-pressed={view === v.value}
            onClick={() => setView(v.value)}
            className={cn(
              'rounded-full border-2 border-foreground px-4 py-1.5 text-[15px] font-medium',
              view === v.value ? 'bg-foreground text-background' : 'bg-card hover:bg-accent',
            )}
          >
            {v.label}
          </button>
        ))}
      </div>
      {view === 'pending' ? <PendingReports /> : <IncidentStatusTable />}
    </div>
  )
}

function PendingReports() {
  const [reports, setReports] = useState<AdminIncident[] | null>(null)
  const [error, setError] = useState(false)
  // Bumped by Retry to re-run the fetch effect.
  const [attempt, setAttempt] = useState(0)
  const [openId, setOpenId] = useState<number | null>(null)
  // Kept separately from `open` so the confirm dialog's text survives its close animation.
  const [deleteTarget, setDeleteTarget] = useState<AdminIncident | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let cancelled = false
    fetchPendingIncidents().then(
      (result) => !cancelled && setReports(result),
      () => !cancelled && setError(true),
    )
    return () => {
      cancelled = true
    }
  }, [attempt])

  const open = reports?.find((r) => r.id === openId) ?? null

  const removeRow = (id: number) => {
    setReports((current) => current?.filter((r) => r.id !== id) ?? null)
    setOpenId(null)
    setConfirmOpen(false)
  }

  const approve = async (report: AdminIncident) => {
    setBusy(true)
    try {
      await approveIncident(report.id)
      removeRow(report.id)
      toast.success('Report approved — now visible on the heat map')
    } catch {
      toast.error(`Couldn't approve ${report.reference}. Please try again.`)
    } finally {
      setBusy(false)
    }
  }

  const remove = async (report: AdminIncident) => {
    setBusy(true)
    try {
      await deleteIncident(report.id)
      removeRow(report.id)
      toast.success(`${report.reference} deleted`)
    } catch {
      toast.error(`Couldn't delete ${report.reference}. Please try again.`)
    } finally {
      setBusy(false)
    }
  }

  if (error) {
    return (
      <div className="flex flex-col items-start gap-3 rounded-xl border-2 border-foreground bg-card p-6 shadow-hard-lg">
        <p className="font-mono text-[12px] text-destructive uppercase">Couldn't load pending reports</p>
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

  if (reports !== null && reports.length === 0) {
    return (
      <div className="flex min-h-48 items-center justify-center rounded-xl border-2 border-dashed border-foreground bg-[repeating-linear-gradient(135deg,var(--background)_0_10px,var(--muted)_10px_20px)] p-6 text-center">
        <div className="text-eyebrow">No reports waiting for review</div>
      </div>
    )
  }

  return (
    <>
      <Table>
        <TableHeader className="bg-brand-orange">
          <TableRow>
            <TableHead>Reference</TableHead>
            <TableHead>Category</TableHead>
            <TableHead>Priority</TableHead>
            <TableHead>Reporter</TableHead>
            <TableHead>Submitted</TableHead>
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
                <TableRow
                  key={report.id}
                  tabIndex={0}
                  onClick={() => setOpenId(report.id)}
                  onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setOpenId(report.id)}
                  className="cursor-pointer outline-none focus-visible:bg-accent"
                >
                  <TableCell className="font-mono text-[13px]">{report.reference}</TableCell>
                  <TableCell className="font-bold">{report.category}</TableCell>
                  <TableCell>
                    <Badge variant={SEVERITY_BADGE[report.severity]}>{SEVERITY_LABEL[report.severity]}</Badge>
                  </TableCell>
                  <TableCell className={report.is_anonymous ? 'text-muted-foreground italic' : undefined}>
                    {report.reporter_name}
                  </TableCell>
                  <TableCell className="font-mono text-[13px]">{formatWhen(report.created_at)}</TableCell>
                  <TableCell className="text-lg">↗</TableCell>
                </TableRow>
              ))}
        </TableBody>
      </Table>

      <Dialog open={open !== null} onOpenChange={(next) => !next && setOpenId(null)}>
        {open && (
          <DialogContent className="max-h-[90svh] gap-0 overflow-y-auto p-0 sm:max-w-lg">
            <div className="border-b-2 border-foreground bg-brand-orange px-5 py-2.5 pr-14 font-mono text-[12px] text-ink uppercase">
              Pending review · {open.reference}
            </div>
            <div className="flex flex-col gap-4 p-5">
              <div className="flex flex-wrap gap-1.5">
                <Badge variant={SEVERITY_BADGE[open.severity]}>{SEVERITY_LABEL[open.severity]} priority</Badge>
                <Badge variant="orange">{open.category}</Badge>
                {open.report_type === 'quick' && <Badge variant="lavender">Quick report</Badge>}
              </div>
              <DialogTitle className="text-display text-[34px] leading-[0.95]">
                {open.building_name ?? open.category}
              </DialogTitle>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
                <div>
                  <dt className="text-eyebrow text-muted-foreground">Occurred</dt>
                  <dd className="font-bold">{formatWhen(open.occurred_at)}</dd>
                </div>
                <div>
                  <dt className="text-eyebrow text-muted-foreground">Submitted</dt>
                  <dd className="font-bold">{formatWhen(open.created_at)}</dd>
                </div>
                <div>
                  <dt className="text-eyebrow text-muted-foreground">Reporter</dt>
                  <dd className="font-bold">{open.reporter_name}</dd>
                </div>
                <div>
                  <dt className="text-eyebrow text-muted-foreground">Where</dt>
                  <dd className="font-bold">
                    <BuildingLabel name={open.building_name} fallback={open.location_text ?? 'Pin only'} />
                  </dd>
                </div>
              </dl>
              <p className="text-[15px] whitespace-pre-line">{open.description}</p>
              <div className="overflow-hidden rounded-lg border-2 border-foreground">
                <CampusMap className="h-48 min-h-48" center={[open.latitude, open.longitude]} zoom={17}>
                  <Marker position={[open.latitude, open.longitude]} icon={OPEN_ICON} interactive={false} />
                </CampusMap>
              </div>
              <div className="flex flex-col gap-2">
                <Button disabled={busy} onClick={() => void approve(open)} className="w-full justify-between">
                  Approve <span className="text-lg leading-none">↗</span>
                </Button>
                <Button
                  variant="destructive"
                  disabled={busy}
                  onClick={() => {
                    setDeleteTarget(open)
                    setConfirmOpen(true)
                  }}
                  className="w-full"
                >
                  Delete
                </Button>
              </div>
            </div>
          </DialogContent>
        )}
      </Dialog>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {deleteTarget?.reference}?</AlertDialogTitle>
            <AlertDialogDescription>
              The report and its votes are removed permanently. This can't be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Keep it</AlertDialogCancel>
            <Button variant="destructive" disabled={busy || !deleteTarget}
              onClick={() => deleteTarget && void remove(deleteTarget)}>
              Delete report
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
