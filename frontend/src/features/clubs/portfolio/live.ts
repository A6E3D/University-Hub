// Owner: Muhammad Abeed Hassan. "Is this event happening right now?" - shared
// by the club page and the profile page so both use exactly the same rule.
import { useEffect, useState } from 'react'
import { parseISO } from 'date-fns'

/** How often a page re-checks which events are live, so a card turns
 * "Happening now" when its event starts without a reload. */
const LIVE_TICK_MS = 30_000

/** Live = started and not ended yet (same rule as the dashboard's "Live
 * now"). Cancelled events are never live. */
export function isLive(
  event: { start_time: string; end_time: string | null; status?: string },
  now: number,
): boolean {
  return (
    event.status !== 'cancelled' &&
    parseISO(event.start_time).getTime() <= now &&
    (event.end_time === null || now < parseISO(event.end_time).getTime())
  )
}

/** Clock that ticks every LIVE_TICK_MS (one timer per section). */
export function useNow(): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), LIVE_TICK_MS)
    return () => window.clearInterval(id)
  }, [])
  return now
}
