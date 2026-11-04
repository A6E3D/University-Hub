import { MenuIcon } from 'lucide-react'
import { useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { Logo } from '@/components/logo'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { cn } from '@/lib/utils'
import { useAuth } from '@/providers/auth-provider'
import { useProfile } from '@/providers/profile-provider'
import { useTheme } from '@/providers/theme-provider'

type NavItem = { to: string; label: string }

// The dashboard *is* the campus map, so "Map" goes home rather than to /map.
const PRIMARY_NAV: NavItem[] = [
  { to: '/dashboard', label: 'Map' },
  { to: '/events', label: 'Events' },
  { to: '/clubs', label: 'Clubs' },
  // The table page links on to My reports and the full report form; the heat
  // map is a toggle on the dashboard map.
  { to: '/incidents', label: 'Incidents' },
]

const ADMIN_NAV: NavItem = { to: '/admin', label: 'Admin' }

function initials(name: string | undefined): string {
  if (!name) return '?'
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join('')
}

// Nav pills from the design: transparent until active, then solid ink.
const pillBase =
  'inline-flex h-9 items-center gap-1.5 rounded-full border-2 px-4 text-[15px] font-medium whitespace-nowrap transition-colors'

function pillClass(active: boolean) {
  return cn(
    pillBase,
    active
      ? 'border-foreground bg-foreground text-background'
      : 'border-transparent text-foreground hover:border-foreground',
  )
}

/** Top nav + page outlet for every signed-in page (docs/team-plan.md §6). */
export function AppShell() {
  const navigate = useNavigate()
  const { signOut } = useAuth()
  const { profile, isAdmin } = useProfile()
  const { theme, setTheme } = useTheme()
  const [mobileOpen, setMobileOpen] = useState(false)

  const mobileNav = [...PRIMARY_NAV, ...(isAdmin ? [ADMIN_NAV] : [])]

  const handleSignOut = () => {
    // Navigate first: clearing the session first would trigger
    // ProtectedRoute's own redirect to /sign-in (see CLAUDE.md).
    navigate('/', { replace: true })
    void signOut()
  }

  return (
    <div className="flex min-h-svh flex-col bg-background">
      <header className="sticky top-0 z-40 flex h-16 shrink-0 items-stretch border-b-2 border-foreground bg-background">
        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetTrigger
            render={
              <button
                type="button"
                className="flex w-14 items-center justify-center border-r-2 border-foreground lg:hidden"
                aria-label="Open menu"
              />
            }
          >
            <MenuIcon className="size-5" />
          </SheetTrigger>
          <SheetContent side="left" className="gap-0 p-0">
            <SheetHeader className="border-b-2 border-foreground p-4">
              <SheetTitle>
                <Logo />
              </SheetTitle>
            </SheetHeader>
            <nav className="flex flex-col">
              {mobileNav.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      'border-b border-line px-4 py-3.5 text-[15px] font-semibold',
                      isActive ? 'bg-foreground text-background' : 'hover:bg-accent',
                    )
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>
          </SheetContent>
        </Sheet>

        <Link
          to="/dashboard"
          className="flex shrink-0 items-center border-r-2 border-foreground px-4 sm:px-5"
          aria-label="University Hub home"
        >
          <span className="sm:hidden">
            <Logo compact />
          </span>
          <span className="hidden sm:inline">
            <Logo />
          </span>
        </Link>

        <nav className="hidden items-center gap-1.5 px-3.5 lg:flex">
          {PRIMARY_NAV.map((item) => (
            <NavLink key={item.to} to={item.to} className={({ isActive }) => pillClass(isActive)}>
              {item.label}
            </NavLink>
          ))}
          {isAdmin && (
            <NavLink to={ADMIN_NAV.to} className={({ isActive }) => pillClass(isActive)}>
              {ADMIN_NAV.label}
            </NavLink>
          )}
        </nav>

        <div className="ml-auto flex items-stretch">
          <Link
            to="/incidents/report"
            // Always visible (the mobile menu has no report entry), just
            // shorter on small screens.
            className="flex items-center gap-2 border-l-2 border-foreground bg-foreground px-3 text-[15px] font-semibold whitespace-nowrap text-background hover:bg-destructive hover:text-cream sm:gap-3 sm:px-5"
          >
            <span className="sm:hidden">Report</span>
            <span className="hidden sm:inline">Report incident</span>
            <span className="text-xl leading-none">↗</span>
          </Link>
          <div className="flex items-center border-l-2 border-foreground px-3">
            <DropdownMenu>
              <DropdownMenuTrigger
                render={<Button variant="ghost" size="icon" className="rounded-full" aria-label="Account" />}
              >
                <Avatar>
                  <AvatarFallback>{initials(profile?.full_name)}</AvatarFallback>
                </Avatar>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuGroup>
                  <DropdownMenuLabel className="normal-case">
                    <span className="block truncate font-sans text-sm font-semibold tracking-normal text-foreground">
                      {profile?.full_name}
                    </span>
                    <span className="block truncate tracking-normal">{profile?.email}</span>
                  </DropdownMenuLabel>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuGroup>
                  <DropdownMenuLabel>Theme</DropdownMenuLabel>
                  <DropdownMenuRadioGroup
                    value={theme}
                    onValueChange={(value) => setTheme(value as typeof theme)}
                  >
                    <DropdownMenuRadioItem value="light">Light</DropdownMenuRadioItem>
                    <DropdownMenuRadioItem value="dark">Dark</DropdownMenuRadioItem>
                    <DropdownMenuRadioItem value="system">System</DropdownMenuRadioItem>
                  </DropdownMenuRadioGroup>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleSignOut}>Sign out</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>
      <main className="flex flex-1 flex-col">
        <Outlet />
      </main>
    </div>
  )
}
