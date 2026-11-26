import { CalendarDays, ChevronRight, LogOut, MapIcon, Monitor, Moon, ShieldCheck, Sun, TriangleAlert, UsersRound } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { Logo } from '@/components/logo'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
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
import { cn } from '@/lib/utils'
import { useAuth } from '@/providers/auth-provider'
import { useProfile } from '@/providers/profile-provider'
import { useTheme } from '@/providers/theme-provider'

type NavItem = { to: string; label: string; icon: LucideIcon }

// Order (Abeed, 2026-11-26): the map is the first thing people see, so it is
// "Home" and comes first. The dashboard *is* the campus map, so "Map" goes to
// /dashboard rather than /map. Icons sit above the labels so each tab is
// recognisable at a glance, and so the same items fit the phone bottom bar.
const PRIMARY_NAV: NavItem[] = [
  { to: '/dashboard', label: 'Map', icon: MapIcon },
  { to: '/clubs', label: 'Clubs', icon: UsersRound },
  { to: '/events', label: 'Events', icon: CalendarDays },
  // The table page links on to My reports and the full report form; the heat
  // map is a toggle on the dashboard map.
  { to: '/incidents', label: 'Incidents', icon: TriangleAlert },
]

const ADMIN_NAV: NavItem = { to: '/admin', label: 'Admin', icon: ShieldCheck }

// Account menu theme switch (Abeed, 2026-11-26).
const THEME_OPTIONS = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
] as const

function initials(name: string | undefined): string {
  if (!name) return '?'
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join('')
}

// Floating pill nav (Abeed, 2026-11-26), concept "A" + a reference shot:
// - The bar is a rounded pill with a thick bottom edge, floating on the page
//   instead of a full-width ruled strip: lighter, and still neo-brutalist
//   (2px ink border, flat colours, no shadow, no blur or glass).
// - Each tab = icon above label. The current page gets a lavender "soft pill"
//   with an ink border; others only show a border on hover.
// - Reporting is an ACTION, not a page you browse to, so it is a separate
//   yellow chip rather than another tab (like "Capture" in the reference).
// v2 (after first review): an even 2px border all round. The 5px bottom
// edge read as a heavy shadow, and the bar felt too short, so it is now 64px
// tall with bigger tabs. v3: 20px corners instead of fully round ends - a
// fully round 64px bar looked like a capsule; the mockup's softer rectangle
// matches the cards and dialogs on the pages.
const pillBar = 'rounded-[20px] border-2 border-foreground bg-card'

function tabClass(active: boolean, className?: string) {
  return cn(
    'flex min-w-[76px] flex-col items-center justify-center gap-1 rounded-2xl border-2 px-4 py-1.5 text-[13px] leading-tight font-semibold whitespace-nowrap transition-colors',
    active ? 'border-foreground bg-brand-lavender text-ink' : 'border-transparent text-foreground hover:border-foreground',
    className,
  )
}

const reportChip =
  'inline-flex h-10 items-center gap-2 rounded-full border-2 border-foreground bg-brand-yellow px-4 text-[15px] font-semibold whitespace-nowrap text-ink transition-colors hover:bg-brand-orange'

// `tabClassName` lets the phone bar share the width evenly between tabs.
function NavTabs({ items, tabClassName }: { items: NavItem[]; tabClassName?: string }) {
  return items.map(({ to, label, icon: Icon }) => (
    <NavLink key={to} to={to} className={({ isActive }) => tabClass(isActive, tabClassName)}>
      <Icon aria-hidden="true" className="size-5" />
      {label}
    </NavLink>
  ))
}

/** Top nav + page outlet for every signed-in page (docs/team-plan.md §6). */
export function AppShell() {
  const navigate = useNavigate()
  const { signOut } = useAuth()
  const { profile, isAdmin } = useProfile()
  const { theme, setTheme } = useTheme()

  const navItems = [...PRIMARY_NAV, ...(isAdmin ? [ADMIN_NAV] : [])]

  const handleSignOut = () => {
    // Navigate first: clearing the session first would trigger
    // ProtectedRoute's own redirect to /sign-in (see CLAUDE.md).
    navigate('/', { replace: true })
    void signOut()
  }

  return (
    <div className="flex min-h-svh flex-col bg-background">
      {/* The strip is exactly 80px (h-20 = 5rem): the map pages size
          themselves as calc(100svh - 5rem), so change both together or the
          maps get cut off or overflow. The 64px pill floats inside it with a
          little page around it. */}
      <header className="sticky top-0 z-40 flex h-20 shrink-0 items-center bg-background px-2 sm:px-3">
        <div className={cn(pillBar, 'flex h-16 w-full items-center gap-1.5 pr-2.5 pl-4')}>
          <Link to="/dashboard" className="mr-2 flex shrink-0 items-center" aria-label="University Hub home">
            {/* Full wordmark on phones (the bar only holds the logo and
                avatar there) and on wide screens; mark only on tablet
                widths, where the tabs need the room. */}
            <span className="md:hidden lg:inline">
              <Logo />
            </span>
            <span className="hidden md:inline lg:hidden">
              <Logo compact />
            </span>
          </Link>

          <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
            <NavTabs items={navItems} />
          </nav>

          <div className="ml-auto flex items-center gap-2">
            <Link to="/incidents/report" className={cn(reportChip, 'hidden md:inline-flex')}>
              <TriangleAlert aria-hidden="true" className="size-[18px]" />
              Report issue
            </Link>
            <DropdownMenu>
              <DropdownMenuTrigger
                render={<Button variant="ghost" size="icon" className="rounded-full" aria-label="Account" />}
              >
                <Avatar>
                  {/* Profile picture when set (Abeed, 2026-11-25); the initials
                      stay as the fallback while it loads or if it fails. */}
                  {profile?.avatar_url && <AvatarImage src={profile.avatar_url} alt="" className="object-cover" />}
                  <AvatarFallback>{initials(profile?.full_name)}</AvatarFallback>
                </Avatar>
              </DropdownMenuTrigger>
              {/* Account menu, redesigned (Abeed, 2026-11-26):
                  - Header like YouTube: picture + name + "View profile" in ONE
                    item, so the whole block opens your profile and there's no
                    separate "View profile" row.
                  - Rounded corners and hairline dividers instead of the 2px
                    ink rules, which were heavier than the content they split.
                  - Theme as a compact 3-way switch (Light / Dark / System)
                    instead of three full rows: same choices, half the height,
                    and the current one is visible at a glance. Still a real
                    radio group, so arrow keys and screen readers work. */}
              {/* sideOffset 18: the avatar sits ~14px above the pill's bottom
                  edge, so the menu opens just BELOW the floating pill instead of
                  overlapping it. */}
              <DropdownMenuContent align="end" sideOffset={18} className="w-72 rounded-2xl p-2">
                {/* A real link (v3): the whole header looks and acts clickable -
                    pointer cursor, hover tint, chevron - and ctrl/middle-click opens
                    the profile in a new tab like any link. */}
                <DropdownMenuItem
                  render={<Link to="/profile" />}
                  className="cursor-pointer gap-3 rounded-xl p-2 hover:bg-accent"
                >
                  <Avatar className="size-11">
                    {profile?.avatar_url && <AvatarImage src={profile.avatar_url} alt="" className="object-cover" />}
                    <AvatarFallback>{initials(profile?.full_name)}</AvatarFallback>
                  </Avatar>
                  <span className="min-w-0">
                    {/* Name only, no email (Abeed, 2026-11-25). */}
                    <span className="block truncate text-[15px] font-semibold">{profile?.full_name}</span>
                    <span className="block text-sm text-muted-foreground">View profile</span>
                  </span>
                  <ChevronRight aria-hidden="true" className="ml-auto size-4 text-muted-foreground" />
                </DropdownMenuItem>
                <DropdownMenuSeparator className="mx-2 my-2 h-px bg-foreground/10" />
                <DropdownMenuGroup>
                  <DropdownMenuLabel className="px-2 pt-0 pb-1.5">Appearance</DropdownMenuLabel>
                  <DropdownMenuRadioGroup
                    value={theme}
                    onValueChange={(value) => setTheme(value as typeof theme)}
                    className="mx-1 grid grid-cols-3 gap-1 rounded-xl bg-muted p-1"
                  >
                    {THEME_OPTIONS.map(({ value, label, icon: Icon }) => (
                      <DropdownMenuRadioItem
                        key={value}
                        value={value}
                        // The row's built-in check mark is hidden: the
                        // highlighted segment already shows the choice.
                        className="flex-col justify-center gap-1 rounded-lg px-1 py-2 text-xs data-checked:bg-card data-checked:shadow-hard-sm [&_[data-slot=dropdown-menu-radio-item-indicator]]:hidden"
                      >
                        <Icon aria-hidden="true" className="size-4" />
                        {label}
                      </DropdownMenuRadioItem>
                    ))}
                  </DropdownMenuRadioGroup>
                </DropdownMenuGroup>
                <DropdownMenuSeparator className="mx-2 my-2 h-px bg-foreground/10" />
                <DropdownMenuItem onClick={handleSignOut} className="gap-3 rounded-xl px-2 py-2">
                  <LogOut aria-hidden="true" />
                  Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>
      {/* isolate = page content gets its own stacking layer. The maps put
          their legend, filters and buttons at z-index 1000 to sit above
          Leaflet's own layers; without this, those also covered the account
          menu (z-50, rendered outside <main>) - the legend sat on top of the
          open menu. Contained here, anything inside a page stays below the
          top bar and below menus / dialogs, whatever z-index it uses.
          pb-36 on phones: room so the bottom bar never hides the end of a
          page. */}
      <main className="isolate flex flex-1 flex-col pb-36 md:pb-0">
        <Outlet />
      </main>

      {/* Phones: the same pill moves to the bottom, where thumbs reach, with
          the report chip floating above it. Replaces the old slide-out menu,
          so every page is one tap away instead of two. The account menu
          (theme, sign out) stays on the avatar at the top. pointer-events
          are off on the wrapper so the gap around the pill doesn't block
          taps on the page behind it. */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex flex-col items-center gap-2 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:hidden">
        <Link to="/incidents/report" className={cn(reportChip, 'pointer-events-auto shadow-hard-sm')}>
          <TriangleAlert aria-hidden="true" className="size-[18px]" />
          Report issue
        </Link>
        <nav aria-label="Main" className={cn(pillBar, 'pointer-events-auto flex w-full max-w-md justify-between p-1.5')}>
          <NavTabs items={navItems} tabClassName="min-w-0 flex-1 px-1" />
        </nav>
      </div>
    </div>
  )
}
