// Owner: Borhan Uddin. Loads data for a page and tracks loading / error /
// success, with a retry. Results are tagged with the request key, so
// "loading" is derived (no setState straight inside the effect, which the
// react-hooks lint rules reject).
import { useCallback, useEffect, useState } from 'react'

type Settled<T> =
  | { key: string; status: 'success'; data: T }
  | { key: string; status: 'error'; error: unknown }

export type RequestState<T> =
  | { status: 'loading' }
  | { status: 'success'; data: T }
  | { status: 'error'; error: unknown }

/**
 * `load` must be stable (wrap it in useCallback) and `key` must change
 * whenever what you're loading changes, e.g. `event:${id}`.
 */
export function useRequest<T>(key: string, load: () => Promise<T>) {
  const [retryCount, setRetryCount] = useState(0)
  const requestKey = `${key}#${retryCount}`
  const [settled, setSettled] = useState<Settled<T> | null>(null)

  useEffect(() => {
    let active = true
    load()
      .then((data) => {
        if (active) setSettled({ key: requestKey, status: 'success', data })
      })
      .catch((error: unknown) => {
        if (active) setSettled({ key: requestKey, status: 'error', error })
      })
    return () => {
      active = false
    }
  }, [requestKey, load])

  const retry = useCallback(() => setRetryCount((count) => count + 1), [])

  /** Replace the loaded data, e.g. with what a publish/cancel call returned. */
  const setData = useCallback(
    (data: T) => setSettled({ key: requestKey, status: 'success', data }),
    [requestKey],
  )

  let state: RequestState<T>
  if (settled === null || settled.key !== requestKey) state = { status: 'loading' }
  else if (settled.status === 'success') state = { status: 'success', data: settled.data }
  else state = { status: 'error', error: settled.error }

  return { state, retry, setData }
}
