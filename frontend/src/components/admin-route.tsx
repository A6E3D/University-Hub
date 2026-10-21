import { Navigate, Outlet } from 'react-router-dom'
import { useProfile } from '@/providers/profile-provider'

/** Admin-only pages. UX only - the backend enforces this with
 * `deps.require_admin` on every /admin/* router. */
export function AdminRoute() {
  const { isAdmin } = useProfile()

  if (!isAdmin) return <Navigate to="/dashboard" replace />

  return <Outlet />
}
