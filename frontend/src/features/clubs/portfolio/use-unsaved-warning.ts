// Owner: Muhammad Abeed Hassan.
import { useEffect } from 'react'

/** Asks before closing or reloading the tab while `dirty`. Same decision as
 * the event form: only the browser-level prompt, because the app uses
 * <Routes> (no data router), so in-app navigation can't be blocked. Each edit
 * window's own Cancel covers leaving it with unsaved work. */
export function useUnsavedWarning(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])
}
