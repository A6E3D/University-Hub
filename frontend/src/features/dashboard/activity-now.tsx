// Owner: Borhan Uddin. "Activity now": the lavender twin of "Incident now".
// One tap, an "are you sure?", and an activity signal ("something's
// happening here") is dropped at your location - no pin. It feeds the lavender
// activity heat map and the per-building counts for 12 hours. The button
// itself is the shared SignalNowButton (signal-now.tsx).
import { ActivityIcon } from 'lucide-react'
import { COOLDOWN_MINUTES, SIGNAL_TTL_HOURS } from './signals'
import { SignalNowButton, type SignalNowConfig, type SignalNowProps } from './signal-now'

const ACTIVITY: SignalNowConfig = {
  kind: 'activity',
  label: 'Activity now',
  icon: <ActivityIcon className="size-4" strokeWidth={3} aria-hidden />,
  buttonClass: 'bg-brand-lavender',
  iconClass: 'text-brand-lavender',
  confirmClass: 'bg-brand-lavender text-ink hover:bg-brand-lavender/90',
  locationBlocked: 'Location is blocked - allow it in your browser to share activity.',
  offCampus: "You're not on campus. Activity can only be shared from campus.",
  sent: (nearName) => `Activity shared${nearName ? ` near ${nearName}` : ''}`,
  againIn: (countdown) => `You can share more activity in ${countdown}`,
  failed: "Couldn't share the activity. Please try again.",
  dialogTitle: 'Share activity here?',
  describe: (near) => (
    <>
      This tells others something's happening at your current location
      {near}. It adds to the activity heat map for {SIGNAL_TTL_HOURS} hours and doesn't show as a pin. You can share
      one every {COOLDOWN_MINUTES} minutes.
    </>
  ),
  confirmLabel: 'Yes, share it',
  sendingLabel: 'Sharing…',
}

export function ActivityNowButton(props: SignalNowProps) {
  return <SignalNowButton config={ACTIVITY} {...props} />
}
