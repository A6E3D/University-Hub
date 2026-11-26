// Owner: Borhan Uddin. The shared one-tap signal button behind
// "Incident now" and "Activity now": location + campus checks, an "are you
// sure?" dialog, sending, and the cooldown countdown. Each kind only supplies
// its wording and colours (see incident-now.tsx, activity-now.tsx).
import { useState, type ReactNode } from 'react'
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
  type SignalKind,
} from './signals'
import type { CurrentLocation } from './use-current-location'

/** Everything that differs between the signal kinds. Class names are full
 * literals so Tailwind picks them up. */
export type SignalNowConfig = {
  kind: SignalKind
  label: string
  icon: ReactNode
  /** Button background, e.g. `bg-brand-orange`. */
  buttonClass: string
  /** The ink icon tile's glyph colour, e.g. `text-brand-orange`. */
  iconClass: string
  /** The dialog's confirm button. */
  confirmClass: string
  locationBlocked: string
  offCampus: string
  sent: (nearName: string | null) => string
  againIn: (countdown: string) => string
  failed: string
  dialogTitle: string
  /** The dialog text; `near` is " near <building>" or nothing. */
  describe: (near: ReactNode) => ReactNode
  /** Extra dialog content under the description; `close` closes the dialog. */
  extra?: (close: () => void) => ReactNode
  confirmLabel: string
  sendingLabel: string
}

export type SignalNowProps = {
  location: CurrentLocation
  buildings: Building[]
  className: string
  /** After a signal is sent: show it (heat map on) and refetch. */
  onSent: () => void
}

export function SignalNowButton({ config, location, buildings, className, onSent }: SignalNowProps & { config: SignalNowConfig }) {
  const [open, setOpen] = useState(false)
  const [sending, setSending] = useState(false)
  const { remaining, start } = useCooldown(config.kind)

  const here = location.position
  const near = here ? nearestBuilding(buildings, here) : null

  const press = () => {
    if (remaining > 0) return
    if (!here) {
      toast(location.status === 'denied' ? config.locationBlocked : 'Still finding your location…')
      return
    }
    if (!isOnCampus(here)) {
      toast(config.offCampus)
      return
    }
    setOpen(true)
  }

  const confirm = async () => {
    if (!here) return
    setSending(true)
    try {
      await sendSignal(config.kind, here)
      start(COOLDOWN_MINUTES * 60)
      setOpen(false)
      toast.success(config.sent(near?.name ?? null), {
        description: `It shows on the heat map for the next ${SIGNAL_TTL_HOURS} hours.`,
      })
      onSent()
    } catch (e) {
      const wait = retryAfter(e)
      if (wait !== null) {
        start(wait)
        setOpen(false)
        toast(`${config.againIn(formatCountdown(wait))}.`)
      } else {
        toast.error(apiErrorMessage(e, config.failed))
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
        title={cooling ? config.againIn(formatCountdown(remaining)) : undefined}
        className={cn(className, config.buttonClass, cooling && 'cursor-not-allowed opacity-70 active:translate-0 active:shadow-[5px_5px_0_var(--ink)]')}
      >
        <span className={cn('grid size-[26px] place-items-center rounded-[4px] bg-ink text-[17px]', config.iconClass)}>{config.icon}</span>
        {cooling ? `Again in ${formatCountdown(remaining)}` : config.label}
      </button>

      <AlertDialog open={open} onOpenChange={(next) => !sending && setOpen(next)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{config.dialogTitle}</AlertDialogTitle>
            <AlertDialogDescription>
              {config.describe(near ? <> near <strong className="text-foreground">{near.name}</strong></> : null)}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {config.extra?.(() => setOpen(false))}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={sending}>Cancel</AlertDialogCancel>
            <Button disabled={sending} onClick={() => void confirm()} className={config.confirmClass}>
              {sending ? config.sendingLabel : config.confirmLabel}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
