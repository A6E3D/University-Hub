import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/providers/auth-provider'
import { useProfile } from '@/providers/profile-provider'

export function DashboardPage() {
  const navigate = useNavigate()
  const { signOut } = useAuth()
  const { profile } = useProfile()

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4">
      <h1 className="text-2xl font-semibold text-foreground">
        Welcome, {profile?.full_name}
      </h1>
      <p className="text-muted-foreground">{profile?.email}</p>
      <Button
        variant="outline"
        onClick={() => {
          navigate('/', { replace: true })
          void signOut()
        }}
      >
        Sign out
      </Button>
    </div>
  )
}
