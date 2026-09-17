import axios from 'axios'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import httpClient from '@/http-client'
import { useAuth } from '@/providers/auth-provider'

type UserProfile = {
  id: string
  email: string
  full_name: string
  created_at: string
}

export function DashboardPage() {
  const navigate = useNavigate()
  const { signOut } = useAuth()
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [checking, setChecking] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    httpClient
      .get<UserProfile>('/users/me')
      .then((res) => {
        if (!cancelled) setProfile(res.data)
      })
      .catch((err: unknown) => {
        if (cancelled) return

        if (axios.isAxiosError(err) && err.response?.status === 404) {
          navigate('/onboarding', { replace: true })
          return
        }

        setError('Could not load your profile.')
      })
      .finally(() => {
        if (!cancelled) setChecking(false)
      })

    return () => {
      cancelled = true
    }
  }, [navigate])

  if (checking) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="text-sm text-muted-foreground">Loading...</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="text-sm text-destructive">{error}</p>
      </div>
    )
  }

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
