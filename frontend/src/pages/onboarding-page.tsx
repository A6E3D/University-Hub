import { type FormEvent, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import httpClient from '@/http-client'
import { useProfile } from '@/providers/profile-provider'

export function OnboardingPage() {
  const navigate = useNavigate()
  const { profile, refresh } = useProfile()
  const [fullName, setFullName] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setSubmitting(true)
    setError(null)

    try {
      await httpClient.post('/users/me', { full_name: fullName })
      await refresh()
      navigate('/dashboard', { replace: true })
    } catch {
      setError('Could not save your profile. Please try again.')
      setSubmitting(false)
    }
  }

  if (profile) return <Navigate to="/dashboard" replace />

  return (
    <div className="flex min-h-screen items-center justify-center">
      <form
        onSubmit={handleSubmit}
        className="flex w-full max-w-sm flex-col gap-4"
      >
        <h1 className="text-2xl font-semibold text-foreground">
          What should we call you?
        </h1>
        <Input
          required
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="Full name"
          autoFocus
        />
        {error && <p className="text-sm text-destructive">{error}</p>}
        <Button type="submit" disabled={submitting || !fullName.trim()}>
          {submitting ? 'Saving...' : 'Continue'}
        </Button>
      </form>
    </div>
  )
}
