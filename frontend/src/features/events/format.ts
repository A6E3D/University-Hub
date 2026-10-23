// Owner: Borhan Uddin. Display helpers shared by the events pages (and
// reusable by the map side panel in B7).
import axios from 'axios'
import { format, isSameDay, parseISO } from 'date-fns'

const cad = new Intl.NumberFormat('en-CA', {
  style: 'currency',
  currency: 'CAD',
  currencyDisplay: 'narrowSymbol',
})

/** Event cost is formatted here. */
export function formatCost(cost: number, isFree: boolean): string {
  return isFree ? 'Free' : cad.format(cost)
}

/** "Thu, Oct 23". */
export function formatEventDay(iso: string): string {
  return format(parseISO(iso), 'EEE, MMM d')
}

/** Event time is formatted here. */
export function formatEventTime(startIso: string, endIso: string): string {
  const start = parseISO(startIso)
  const end = parseISO(endIso)
  if (!isSameDay(start, end)) {
    return `${format(start, 'h:mm a')} – ${format(end, 'EEE, MMM d, h:mm a')}`
  }
  const sameHalf = format(start, 'a') === format(end, 'a')
  return `${format(start, sameHalf ? 'h:mm' : 'h:mm a')}–${format(end, 'h:mm a')}`
}

/** Event schedules are formatted here. such as Date and Time */
export function formatEventWhen(startIso: string, endIso: string): string {
  return `${formatEventDay(startIso)} · ${formatEventTime(startIso, endIso)}`
}

/** Formats the number of attendees for an event. */
export function formatAttending(count: number): string {
  return `${count} attending`
}

/** The backend's `detail` message (a string, or the first validation error),
 * or `fallback`. */
export function apiErrorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError<{ detail?: unknown }>(error)) {
    const detail = error.response?.data?.detail
    if (typeof detail === 'string') return detail
    if (Array.isArray(detail) && typeof detail[0]?.msg === 'string') return detail[0].msg
  }
  return fallback
}

export function isNotFound(error: unknown): boolean {
  return axios.isAxiosError(error) && error.response?.status === 404
}
