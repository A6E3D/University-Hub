import { Navigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/providers/auth-provider'

export function SignInPage() {
  const { session, loading, signInWithGoogle } = useAuth()

  if (!loading && session) {
    return <Navigate to="/dashboard" replace />
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 text-center">
      <h1 className="text-2xl font-semibold text-foreground">Sign in</h1>
      <p className="max-w-sm text-muted-foreground">
        Sign in or sign up with your Google account to continue.
      </p>
      <Button onClick={() => void signInWithGoogle()}>
        Continue with Google
      </Button>
    </div>
  )
}
