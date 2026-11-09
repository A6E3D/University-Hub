import { PublicLayout } from '@/components/public-layout'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/providers/auth-provider'

/** Always asks: no skipping ahead with a saved session, and the button always
 * opens Google's account picker (see signInWithGoogle). */
export function SignInPage() {
  const { signInWithGoogle } = useAuth()

  return (
    <PublicLayout>
      <div className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="w-full max-w-md overflow-hidden rounded-xl border-2 border-foreground bg-card shadow-hard-lg">
          <div className="border-b-2 border-foreground bg-brand-yellow px-5 py-2.5 text-eyebrow text-ink">Sign in</div>
          <div className="flex flex-col gap-4 p-6">
            <h1 className="text-display text-5xl">Welcome back.</h1>
            <p className="text-[15px] text-muted-foreground">
              Sign in or sign up with your Google account to continue.
            </p>
            <Button size="lg" className="justify-between" onClick={() => void signInWithGoogle()}>
              Continue with Google <span className="text-lg leading-none">↗</span>
            </Button>
          </div>
        </div>
      </div>
    </PublicLayout>
  )
}
