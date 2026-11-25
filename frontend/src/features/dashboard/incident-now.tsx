// Owner: Mir Shabab Hasnat. "Incident now": one tap, an "are you sure?", and
// an incident signal is dropped at your location - no form, no pin. It only
// feeds the heat map, for 12 hours. Detailed reports use the full form.
// The button itself is the shared SignalNowButton (signal-now.tsx).
import { Link } from 'react-router-dom'
import { COOLDOWN_MINUTES, SIGNAL_TTL_HOURS } from './signals'
import { SignalNowButton, type SignalNowConfig, type SignalNowProps } from './signal-now'

const INCIDENT: SignalNowConfig = {
  kind: 'incident',
  label: 'Incident now',
  icon: '!',
  buttonClass: 'bg-brand-orange',
  iconClass: 'text-brand-orange',
  confirmClass: 'bg-brand-orange text-ink hover:bg-brand-orange/90',
  locationBlocked: 'Location is blocked - allow it in your browser to mark an incident.',
  offCampus: "You're not on campus. Use the full report form to report something elsewhere.",
  sent: (nearName) => `Incident marked${nearName ? ` near ${nearName}` : ''}`,
  againIn: (countdown) => `You can mark another incident in ${countdown}`,
  failed: "Couldn't mark the incident. Please try again.",
  dialogTitle: 'Mark an incident here?',
  describe: (near) => (
    <>
      This drops an incident signal at your current location
      {near}. It adds to the heat map for {SIGNAL_TTL_HOURS} hours and doesn't show as a pin. You can mark one every{' '}
      {COOLDOWN_MINUTES} minutes.
    </>
  ),
  extra: (close) => (
    <p className="text-sm">
      Need to describe it?{' '}
      <Link to="/incidents/report" onClick={close}>
        Use the full report form
      </Link>
      .
    </p>
  ),
  confirmLabel: 'Yes, mark it',
  sendingLabel: 'Marking…',
}

export function IncidentNowButton(props: SignalNowProps) {
  return <SignalNowButton config={INCIDENT} {...props} />
}
