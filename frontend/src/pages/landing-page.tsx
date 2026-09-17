import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'

export function LandingPage() {
  const navigate = useNavigate()

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 text-center">
      <h1 className="text-4xl font-semibold text-foreground">Welcome</h1>
      <p className="max-w-md text-muted-foreground">
        Sign in with Google to get started.
      </p>
      <Button onClick={() => navigate('/sign-in')}>Get Started</Button>
    </div>
  )
}
