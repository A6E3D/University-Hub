import { type FormEvent, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { PublicLayout } from '@/components/public-layout'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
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
    <PublicLayout>
      <div className="flex flex-1 items-center justify-center px-4 py-12">
        <form
          onSubmit={handleSubmit}
          className="w-full max-w-md overflow-hidden rounded-xl border-2 border-foreground bg-card shadow-hard-lg"
        >
          <div className="border-b-2 border-foreground bg-brand-pink px-5 py-2.5 text-eyebrow text-ink">
            One last step
          </div>
          <div className="flex flex-col gap-4 p-6">
            <h1 className="text-display text-5xl">What should we call you?</h1>
            <div className="flex flex-col gap-2">
              <Label htmlFor="full-name">Full name</Label>
              <Input
                id="full-name"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Hal Jordan"
                autoFocus
              />
            </div>
            {error && <p className="text-eyebrow text-destructive">{error}</p>}
            <Button type="submit" size="lg" className="justify-between" disabled={submitting || !fullName.trim()}>
              {submitting ? 'Saving...' : 'Continue'} <span className="text-lg leading-none">↗</span>
            </Button>
          </div>
        </form>
      </div>
    </PublicLayout>
  )
}
