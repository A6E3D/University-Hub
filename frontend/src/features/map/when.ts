// Owner: Borhan Uddin (B6). The sidebar's date filter, kept in the URL as
// ?when=today|week (no param = all upcoming), and the GET /map/events
// from/to window each one maps to.
import { addDays, startOfDay } from 'date-fns'

export type When = 'today' | 'week' | 'all'

export const WHEN_OPTIONS: { value: When; label: string }[] = [
  { value: 'today', label: 'Today' },
  { value: 'week', label: 'This week' },
  { value: 'all', label: 'All upcoming' },
]

/** Anything unknown in the URL falls back to the default. */
export function parseWhen(value: string | null): When {
  return value === 'today' || value === 'week' ? value : 'all'
}

/**
 * Local-time window for the filter. "This week" is the next 7 days from the
 * start of today, not the calendar week, so it isn't nearly empty on a
 * Saturday. The backend already drops ended events, so `from` only needs to
 * cover events that started earlier today and are still running.
 */
export function whenRange(when: When, now: Date = new Date()): { from?: string; to?: string } {
  if (when === 'all') return {}
  const from = startOfDay(now)
  const to = addDays(from, when === 'today' ? 1 : 7)
  return { from: from.toISOString(), to: to.toISOString() }
}
