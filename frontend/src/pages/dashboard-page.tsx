import {
  CalendarDaysIcon,
  FlameIcon,
  MapIcon,
  ShieldCheckIcon,
  TriangleAlertIcon,
  UsersIcon,
  type LucideIcon,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { Page } from '@/components/page'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useProfile } from '@/providers/profile-provider'

type HubLink = { to: string; title: string; description: string; icon: LucideIcon }

const LINKS: HubLink[] = [
  { to: '/events', title: 'Events', description: 'Browse upcoming campus events.', icon: CalendarDaysIcon },
  { to: '/clubs', title: 'Clubs', description: 'Find clubs or request a new one.', icon: UsersIcon },
  { to: '/map', title: 'Campus map', description: 'See what is happening where.', icon: MapIcon },
  {
    to: '/incidents/report',
    title: 'Report an incident',
    description: 'Tell us about a problem on campus.',
    icon: TriangleAlertIcon,
  },
  { to: '/incidents/map', title: 'Incident heat map', description: 'Where issues are concentrated.', icon: FlameIcon },
]

const ADMIN_LINK: HubLink = {
  to: '/admin',
  title: 'Admin',
  description: 'Approve clubs, manage club admins, moderate reports.',
  icon: ShieldCheckIcon,
}

export function DashboardPage() {
  const { profile, isAdmin } = useProfile()
  const firstName = profile?.full_name.split(/\s+/)[0]

  return (
    <Page title={`Welcome, ${firstName}`} description="What would you like to do today?">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[...LINKS, ...(isAdmin ? [ADMIN_LINK] : [])].map(({ to, title, description, icon: Icon }) => (
          <Link key={to} to={to} className="group rounded-4xl outline-none focus-visible:ring-3 focus-visible:ring-ring/30">
            <Card className="h-full transition-colors group-hover:bg-muted/50">
              <CardHeader>
                <Icon className="mb-2 size-5 text-muted-foreground" />
                <CardTitle>{title}</CardTitle>
                <CardDescription>{description}</CardDescription>
              </CardHeader>
            </Card>
          </Link>
        ))}
      </div>
    </Page>
  )
}
