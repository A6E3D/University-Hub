// Owner: Mir Shabab Hasnat. "Incident now": one tap, an "are you sure?", and
// an incident signal is dropped at your location - no form, no pin. It only
// feeds the heat map, for 12 hours. Detailed reports use the full form.
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { apiErrorMessage } from '@/features/events/format'
import { isOnCampus } from '@/lib/campus'
import { cn } from '@/lib/utils'
import type { Building } from '@/types/building'
import { nearestBuilding } from './items'
import {
  COOLDOWN_MINUTES,
  SIGNAL_TTL_HOURS,
  formatCountdown,
  retryAfter,
  sendSignal,
  useCooldown,
} from './signals'
import type { CurrentLocation } from './use-current-location'

type IncidentNowProps = {
  location: CurrentLocation
  buildings: Building[]
  className: string
  /** After a signal is sent: show it (heat map on) and refetch. */
  onSent: () => void
}

export function IncidentNowButton({ location, buildings, className, onSent }: IncidentNowProps) {
  const [open, setOpen] = useState(false)
  const [sending, setSending] = useState(false)
  const { remaining, start } = useCooldown('incident')

  const here = location.position
  const near = here ? nearestBuilding(buildings, here) : null

  const press = () => {
    if (remaining > 0) return
    if (!here) {
      toast(
        location.status === 'denied'
          ? 'Location is blocked - allow it in your browser to mark an incident.'
          : 'Still finding your location…',
      )
      return
    }
    if (!isOnCampus(here)) {
      toast("You're not on campus. Use the full report form to report something elsewhere.")
      return
    }
    setOpen(true)
  }

  const confirm = async () => {
    if (!here) return
    setSending(true)
    try {
      await sendSignal('incident', here)
      start(COOLDOWN_MINUTES * 60)
      setOpen(false)
      toast.success(`Incident marked${near ? ` near ${near.name}` : ''}`, {
        description: `It shows on the heat map for the next ${SIGNAL_TTL_HOURS} hours.`,
      })
      onSent()
    } catch (e) {
      const wait = retryAfter(e)
      if (wait !== null) {
        start(wait)
        setOpen(false)
        toast(`You can mark another incident in ${formatCountdown(wait)}.`)
      } else {
        toast.error(apiErrorMessage(e, "Couldn't mark the incident. Please try again."))
      }
    } finally {
      setSending(false)
    }
  }

  const cooling = remaining > 0

  return (
    <>
      <button
        type="button"
        onClick={press}
        aria-disabled={cooling}
        title={cooling ? `You can mark another incident in ${formatCountdown(remaining)}` : undefined}
        className={cn(className, 'bg-brand-orange', cooling && 'cursor-not-allowed opacity-70 active:translate-0 active:shadow-[5px_5px_0_var(--ink)]')}
      >
        <span className="grid size-[26px] place-items-center rounded-[4px] bg-ink text-[17px] text-brand-orange">!</span>
        {cooling ? `Again in ${formatCountdown(remaining)}` : 'Incident now'}
      </button>

      <AlertDialog open={open} onOpenChange={(next) => !sending && setOpen(next)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Mark an incident here?</AlertDialogTitle>
            <AlertDialogDescription>
              This drops an incident signal at your current location
              {near ? <> near <strong className="text-foreground">{near.name}</strong></> : null}. It adds to the heat map
              for {SIGNAL_TTL_HOURS} hours and doesn't show as a pin. You can mark one every {COOLDOWN_MINUTES} minutes.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <p className="text-sm">
            Need to describe it?{' '}
            <Link to="/incidents/report" onClick={() => setOpen(false)}>
              Use the full report form
            </Link>
            .
          </p>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={sending}>Cancel</AlertDialogCancel>
            <Button disabled={sending} onClick={() => void confirm()} className="bg-brand-orange text-ink hover:bg-brand-orange/90">
              {sending ? 'Marking…' : 'Yes, mark it'}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
