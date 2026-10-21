import { MenuIcon } from 'lucide-react'
import { useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button, buttonVariants } from '@/components/ui/button'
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

const PRIMARY_NAV: NavItem[] = [
  { to: '/events', label: 'Events' },
  { to: '/clubs', label: 'Clubs' },
  { to: '/map', label: 'Map' },
]

const INCIDENT_NAV: NavItem[] = [
  { to: '/incidents/report', label: 'Report an incident' },
  { to: '/incidents/map', label: 'Heat map' },
  { to: '/incidents/mine', label: 'My reports' },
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

function navLinkClass({ isActive }: { isActive: boolean }) {
  return cn(
    buttonVariants({ variant: 'ghost', size: 'sm' }),
    isActive && 'bg-muted text-foreground',
  )
}

/** Top nav + page outlet for every signed-in page (docs/team-plan.md §6). */
export function AppShell() {
  const navigate = useNavigate()
  const { signOut } = useAuth()
  const { profile, isAdmin } = useProfile()
  const { theme, setTheme } = useTheme()
  const [mobileOpen, setMobileOpen] = useState(false)

  const handleSignOut = () => {
    // Navigate first: clearing the session first would trigger
    // ProtectedRoute's own redirect to /sign-in (see CLAUDE.md).
    navigate('/', { replace: true })
    void signOut()
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="sticky top-0 z-40 border-b bg-background/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-2 px-4">
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger
              render={<Button variant="ghost" size="icon-sm" className="md:hidden" aria-label="Open menu" />}
            >
              <MenuIcon />
            </SheetTrigger>
            <SheetContent side="left" className="gap-1 p-4">
              <SheetHeader className="p-0 pb-2">
                <SheetTitle>University Hub</SheetTitle>
              </SheetHeader>
              {[...PRIMARY_NAV, ...INCIDENT_NAV, ...(isAdmin ? [ADMIN_NAV] : [])].map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={(state) => cn(navLinkClass(state), 'justify-start')}
                  onClick={() => setMobileOpen(false)}
                >
                  {item.label}
                </NavLink>
              ))}
            </SheetContent>
          </Sheet>

          <Link to="/dashboard" className="mr-2 font-semibold text-foreground">
            University Hub
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            {PRIMARY_NAV.map((item) => (
              <NavLink key={item.to} to={item.to} className={navLinkClass}>
                {item.label}
              </NavLink>
            ))}
            <DropdownMenu>
              <DropdownMenuTrigger render={<Button variant="ghost" size="sm" />}>
                Incidents
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                {INCIDENT_NAV.map((item) => (
                  <DropdownMenuItem key={item.to} onClick={() => navigate(item.to)}>
                    {item.label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            {isAdmin && (
              <NavLink to={ADMIN_NAV.to} className={navLinkClass}>
                {ADMIN_NAV.label}
              </NavLink>
            )}
          </nav>

          <div className="ml-auto">
            <DropdownMenu>
              <DropdownMenuTrigger
                render={<Button variant="ghost" size="icon" className="rounded-full" aria-label="Account" />}
              >
                <Avatar size="sm">
                  <AvatarFallback>{initials(profile?.full_name)}</AvatarFallback>
                </Avatar>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuGroup>
                  <DropdownMenuLabel>
                    <span className="block truncate font-medium text-foreground">
                      {profile?.full_name}
                    </span>
                    <span className="block truncate">{profile?.email}</span>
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
