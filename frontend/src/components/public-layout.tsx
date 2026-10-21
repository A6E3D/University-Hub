import { Link } from 'react-router-dom'
import { Logo } from '@/components/logo'

/** Frame for the signed-out pages (landing, sign-in, onboarding). */
export function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col bg-background">
      <header className="flex h-16 shrink-0 items-stretch border-b-2 border-foreground">
        <Link to="/" className="flex items-center border-r-2 border-foreground px-5" aria-label="University Hub home">
          <Logo />
        </Link>
      </header>
      <main className="flex flex-1 flex-col">{children}</main>
    </div>
  )
}
