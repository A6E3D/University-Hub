import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '@/providers/auth-provider'

export function ProtectedRoute() {
  const { session, loading } = useAuth()

  console.log('[protected-route]', { loading, hasSession: !!session })

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="text-sm text-muted-foreground">Loading...</p>
      </div>
    )
  }

  if (!session) {
    console.log('[protected-route] no session, redirecting to /sign-in')
    return <Navigate to="/sign-in" replace />
  }

  return <Outlet />
}
