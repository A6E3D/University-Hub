import { Navigate, Outlet } from 'react-router-dom'
import { FullPageMessage } from '@/components/full-page-message'
import { Button } from '@/components/ui/button'
import { useProfile } from '@/providers/profile-provider'

/** Gates every app page on having a `users` profile row. Like
 * ProtectedRoute, this is UX only - the backend enforces it via
 * `deps.get_current_profile`. */
export function RequireProfile() {
  const { loading, needsOnboarding, error, refresh } = useProfile()

  if (loading) return <FullPageMessage>Loading...</FullPageMessage>

  if (needsOnboarding) return <Navigate to="/onboarding" replace />

  if (error) {
    return (
      <FullPageMessage tone="error">
        <p>{error}</p>
        <Button variant="outline" size="sm" className="mt-3" onClick={() => void refresh()}>
          Retry
        </Button>
      </FullPageMessage>
    )
  }

  return <Outlet />
}
