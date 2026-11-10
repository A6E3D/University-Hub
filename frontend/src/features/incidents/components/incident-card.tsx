// Owner: Mir Shabab Hasnat (S3). The heat map sidebar's incident detail
// panel (docs/team-plan.md §6.3) with optimistic up/down voting. Mount it
// with `key={incidentId}` so switching incidents starts fresh.
import { format } from 'date-fns'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { BuildingLabel } from '@/components/building-label'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import { useProfile } from '@/providers/profile-provider'
import { fetchIncident, setIncidentStatus, voteOnIncident } from '../api'
import { RESOLUTION_STEPS, SEVERITY_BADGE, SEVERITY_LABEL } from '../severity'
import type { IncidentDetail, ResolutionStatus, Vote } from '../types'

type IncidentCardProps = {
  incidentId: number
  onBack: () => void
  /** Called after a vote that changed the incident's severity. */
  onSeverityChange: () => void
  /** Called after an admin changed the resolution status. */
  onStatusChange?: () => void
}

/** The tallies after the caller's vote changes from `detail.my_vote` to `next`. */
function withVote(detail: IncidentDetail, next: Vote): IncidentDetail {
  const prev = detail.my_vote
  return {
    ...detail,
    my_vote: next,
    score: detail.score - prev + next,
    upvotes: detail.upvotes - (prev === 1 ? 1 : 0) + (next === 1 ? 1 : 0),
    downvotes: detail.downvotes - (prev === -1 ? 1 : 0) + (next === -1 ? 1 : 0),
  }
}

export function IncidentCard({ incidentId, onBack, onSeverityChange, onStatusChange }: IncidentCardProps) {
  const { isAdmin } = useProfile()
  const [detail, setDetail] = useState<IncidentDetail | null>(null)
  const [error, setError] = useState(false)
  const [voting, setVoting] = useState(false)
  // Bumped by Retry to re-run the fetch effect.
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    fetchIncident(incidentId).then(
      (result) => !cancelled && setDetail(result),
      () => !cancelled && setError(true),
    )
    return () => {
      cancelled = true
    }
  }, [incidentId, attempt])

  const vote = async (value: 1 | -1) => {
    if (!detail || voting) return
    const before = detail
    // Pressing your current vote again removes it.
    const next: Vote = detail.my_vote === value ? 0 : value
    setDetail(withVote(detail, next))
    setVoting(true)
    try {
      const result = await voteOnIncident(detail.id, next)
      setDetail((current) => current && { ...current, score: result.score, my_vote: result.my_vote, severity: result.severity })
      if (result.severity !== before.severity) {
        toast.success(`Severity is now ${SEVERITY_LABEL[result.severity].toLowerCase()}`)
        onSeverityChange()
      }
    } catch {
      setDetail(before)
      toast.error("Couldn't save your vote. Please try again.")
    } finally {
      setVoting(false)
    }
  }

  /** Admins only (the backend checks too): move the report along the tracker. */
  const changeStatus = async (next: ResolutionStatus) => {
    if (!detail || detail.resolution_status === next || voting) return
    const before = detail
    setDetail({ ...detail, resolution_status: next })
    setVoting(true)
    try {
      await setIncidentStatus(detail.id, next)
      toast.success(`${detail.reference} marked ${RESOLUTION_STEPS.find((s) => s.value === next)?.label.toLowerCase()}`)
      onStatusChange?.()
    } catch {
      setDetail(before)
      toast.error("Couldn't update the status. Please try again.")
    } finally {
      setVoting(false)
    }
  }

  const strip = (
    <div className="flex items-center justify-between gap-3 border-b-2 border-foreground bg-brand-orange px-3 py-2 text-ink">
      <button type="button" onClick={onBack} className="font-mono text-[12px] uppercase hover:underline">
        ← All incidents
      </button>
      <span className="font-mono text-[12px] uppercase">Incident{detail && ` · ${detail.reference}`}</span>
    </div>
  )

  if (error) {
    return (
      <div className="overflow-hidden rounded-xl border-2 border-foreground bg-card shadow-hard-lg">
        {strip}
        <div className="flex flex-col items-start gap-3 p-4">
          <p className="font-mono text-[12px] text-destructive uppercase">Couldn't load this incident</p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setError(false)
              setAttempt((n) => n + 1)
            }}
          >
            Retry
          </Button>
        </div>
      </div>
    )
  }

  if (!detail) {
    return (
      <div className="overflow-hidden rounded-xl border-2 border-foreground bg-card shadow-hard-lg">
        {strip}
        <div className="flex flex-col gap-3 p-4">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      </div>
    )
  }

  const currentStep = RESOLUTION_STEPS.findIndex((step) => step.value === detail.resolution_status)

  return (
    <div className="overflow-hidden rounded-xl border-2 border-foreground bg-card shadow-hard-lg">
      {strip}
      <div className="flex flex-col gap-4 p-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant={SEVERITY_BADGE[detail.severity]}>{SEVERITY_LABEL[detail.severity]} priority</Badge>
          <Badge variant="orange">{detail.category}</Badge>
          {detail.is_dangerous && <Badge variant="red">Urgent</Badge>}
        </div>
        <div>
          <h2 className="text-display text-[34px] leading-[0.95]">{detail.building_name ?? detail.category}</h2>
          {detail.severity !== detail.reported_severity && (
            <p className="mt-1 font-mono text-[11px] text-muted-foreground uppercase">
              Originally {SEVERITY_LABEL[detail.reported_severity].toLowerCase()} · changed by votes
            </p>
          )}
        </div>

        <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
          <div>
            <dt className="text-eyebrow text-muted-foreground">Reported</dt>
            <dd className="font-bold">{format(new Date(detail.occurred_at), 'MMM d · h:mm a')}</dd>
          </div>
          <div>
            <dt className="text-eyebrow text-muted-foreground">Reports</dt>
            {/* The original report plus everyone who said "I see this too". */}
            <dd className="font-bold">{1 + detail.upvotes}</dd>
          </div>
          <div className="col-span-2">
            <dt className="text-eyebrow text-muted-foreground">Where</dt>
            <dd className="font-bold">
              <BuildingLabel name={detail.building_name} fallback={detail.location_text ?? 'On campus'} />
            </dd>
          </div>
        </dl>

        <p className="text-[15px] whitespace-pre-line">{detail.description}</p>

        {/* Status tracker */}
        <div className="rounded-lg border-2 border-foreground bg-background p-3">
          <div className="text-eyebrow mb-2">Status tracker{isAdmin && ' · tap to update'}</div>
          <ol className="grid grid-cols-3 gap-1.5">
            {RESOLUTION_STEPS.map((step, index) => {
              const classes = cn(
                'w-full rounded-sm border-2 border-foreground px-2 py-1.5 text-center font-mono text-[10px] uppercase',
                index < currentStep && 'bg-brand-mint text-ink',
                index === currentStep && 'bg-brand-yellow text-ink',
                index > currentStep && 'bg-card text-muted-foreground',
              )
              return (
                <li key={step.value} aria-current={index === currentStep ? 'step' : undefined}>
                  {isAdmin ? (
                    <button
                      type="button"
                      disabled={voting}
                      aria-pressed={index === currentStep}
                      onClick={() => void changeStatus(step.value)}
                      className={cn(classes, 'hover:bg-accent hover:text-accent-foreground')}
                    >
                      {step.label}
                    </button>
                  ) : (
                    <div className={classes}>{step.label}</div>
                  )}
                </li>
              )
            })}
          </ol>
        </div>

        {/* Votes */}
        <div className="flex items-end justify-between gap-3 border-t border-line pt-3">
          <div>
            <div className="font-display text-[44px] leading-none">
              {detail.score > 0 ? `+${detail.score}` : detail.score}
            </div>
            <div className="text-eyebrow text-muted-foreground">Net votes</div>
          </div>
          <p className="max-w-40 text-right font-mono text-[10px] text-muted-foreground uppercase">
            ±5 net votes moves severity a level
          </p>
        </div>
        <div className="flex flex-col gap-2">
          <Button
            variant={detail.my_vote === 1 ? 'secondary' : 'default'}
            aria-pressed={detail.my_vote === 1}
            disabled={voting}
            onClick={() => void vote(1)}
            className="w-full justify-between"
          >
            {detail.my_vote === 1 ? 'You see this too ✓' : 'I see this too'} <span className="text-lg leading-none">↗</span>
          </Button>
          <Button
            variant={detail.my_vote === -1 ? 'secondary' : 'outline'}
            aria-pressed={detail.my_vote === -1}
            disabled={voting}
            onClick={() => void vote(-1)}
            className="w-full justify-between"
          >
            {detail.my_vote === -1 ? 'Marked not an issue ✓' : 'Not an issue'} <span className="text-lg leading-none">↓</span>
          </Button>
        </div>
      </div>
    </div>
  )
}
