import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { PublicLayout } from '@/components/public-layout'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useAuth } from '@/providers/auth-provider'

// The all-local Docker stack has no Google sign-in (it would need real Google
// credentials), so it shows an email + password form instead. The accounts
// are made by backend/src/backend/local_setup.py. Hosted builds never set this.
const LOCAL_AUTH = import.meta.env.VITE_LOCAL_AUTH === 'true'
const DEMO_ACCOUNTS = [
  { label: 'Demo admin', email: 'admin@example.com', password: 'admin-password' },
  { label: 'Demo student', email: 'student@example.com', password: 'student-password' },
]

/** Always asks: no skipping ahead with a saved session, and the button always
 * opens Google's account picker (see signInWithGoogle). */
export function SignInPage() {
  const { signInWithGoogle, signInWithPassword } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(createAccount: boolean) {
    setBusy(true)
    setError(null)
    const message = await signInWithPassword(email, password, createAccount)
    setBusy(false)
    if (message) setError(message)
    else navigate('/dashboard')
  }

  return (
    <PublicLayout>
      <div className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="w-full max-w-md overflow-hidden rounded-xl border-2 border-foreground bg-card shadow-hard-lg">
          <div className="border-b-2 border-foreground bg-brand-yellow px-5 py-2.5 text-eyebrow text-ink">Sign in</div>
          <div className="flex flex-col gap-4 p-6">
            <h1 className="text-display text-5xl">Welcome back.</h1>
            {LOCAL_AUTH ? (
              <form
                className="flex flex-col gap-3"
                onSubmit={(e) => {
                  e.preventDefault()
                  void submit(false)
                }}
              >
                <p className="text-[15px] text-muted-foreground">
                  This is the local copy, so there is no Google sign-in. Use a demo account, or create your own.
                </p>
                <div className="flex flex-wrap gap-2">
                  {DEMO_ACCOUNTS.map((a) => (
                    <Button
                      key={a.email}
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setEmail(a.email)
                        setPassword(a.password)
                      }}
                    >
                      {a.label}
                    </Button>
                  ))}
                </div>
                <Input type="email" placeholder="Email" aria-label="Email" required value={email} onChange={(e) => setEmail(e.target.value)} />
                <Input type="password" placeholder="Password (6+ characters)" aria-label="Password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} />
                {error && (
                  <p role="alert" className="text-sm text-destructive">
                    {error}
                  </p>
                )}
                <Button size="lg" type="submit" disabled={busy}>
                  Sign in
                </Button>
                <Button size="lg" type="button" variant="outline" disabled={busy} onClick={() => void submit(true)}>
                  Create account
                </Button>
              </form>
            ) : (
              <>
                <p className="text-[15px] text-muted-foreground">
                  Sign in or sign up with your Google account to continue.
                </p>
                <Button size="lg" className="justify-between" onClick={() => void signInWithGoogle()}>
                  Continue with Google <span className="text-lg leading-none">↗</span>
                </Button>
              </>
            )}
          </div>
        </div>
      </div>
    </PublicLayout>
  )
}
