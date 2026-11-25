// Owner: Mir Shabab Hasnat. Instant "Incident now" / "Activity now" signals:
// typed calls for /signals and the hooks the dashboard uses.
import axios from 'axios'
import { useCallback, useEffect, useState } from 'react'
import httpClient from '@/http-client'

export type SignalKind = 'incident' | 'activity'

export type Signal = {
  id: number
  kind: SignalKind
  latitude: number
  longitude: number
  /** Nearest building, for the per-area counts. */
  building_id: number | null
  created_at: string
}

/** How long a signal stays on the heat map (backend: services/signals.py). */
export const SIGNAL_TTL_HOURS = 12
export const COOLDOWN_MINUTES = 10

export async function sendSignal(kind: SignalKind, [latitude, longitude]: [number, number]): Promise<Signal> {
  return (await httpClient.post<Signal>('/signals', { kind, latitude, longitude })).data
}

/** Seconds to wait from a 429, or null for any other error. */
export function retryAfter(error: unknown): number | null {
  if (!axios.isAxiosError<{ detail?: { retry_after?: number } }>(error) || error.response?.status !== 429) return null
  return error.response.data?.detail?.retry_after ?? 60
}

/** Signals from the last 12 hours. */
export function useSignals() {
  const [signals, setSignals] = useState<Signal[]>([])
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    httpClient.get<Signal[]>('/signals').then(
      (r) => !cancelled && setSignals(r.data),
      () => {}, // the heat map just shows reports without them
    )
    return () => {
      cancelled = true
    }
  }, [attempt])

  const reload = useCallback(() => setAttempt((n) => n + 1), [])
  return { signals, reload }
}

/** Seconds left on the caller's cooldown for `kind`, ticking down to 0. Seeded
 * from GET /signals/cooldowns so it survives a reload. */
export function useCooldown(kind: SignalKind) {
  const [until, setUntil] = useState<number | null>(null)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    let cancelled = false
    httpClient.get<Record<SignalKind, number>>('/signals/cooldowns').then(
      (r) => !cancelled && r.data[kind] > 0 && setUntil(Date.now() + r.data[kind] * 1000),
      () => {},
    )
    return () => {
      cancelled = true
    }
  }, [kind])

  const remaining = until === null ? 0 : Math.max(0, Math.ceil((until - now) / 1000))

  useEffect(() => {
    if (remaining <= 0) return
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [remaining])

  const start = useCallback((seconds: number) => {
    setNow(Date.now())
    setUntil(Date.now() + seconds * 1000)
  }, [])

  return { remaining, start }
}

export function formatCountdown(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m}:${String(s).padStart(2, '0')}`
}
