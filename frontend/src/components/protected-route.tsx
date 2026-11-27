import { Navigate, Outlet } from 'react-router-dom'
import { FullPageMessage } from '@/components/full-page-message'
import { useAuth } from '@/providers/auth-provider'

export function ProtectedRoute() {
  const { session, loading } = useAuth()

  if (import.meta.env.DEV) console.log('[protected-route]', { loading, hasSession: !!session })

  if (loading) {
    return <FullPageMessage>Loading...</FullPageMessage>
  }

  if (!session) {
    if (import.meta.env.DEV) console.log('[protected-route] no session, redirecting to /sign-in')
    return <Navigate to="/sign-in" replace />
  }

  return <Outlet />
}
