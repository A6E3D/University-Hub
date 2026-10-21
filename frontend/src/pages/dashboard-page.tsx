import { Link } from 'react-router-dom'
import { Page } from '@/components/page'
import { cn } from '@/lib/utils'
import { useProfile } from '@/providers/profile-provider'

type HubLink = { to: string; title: string; description: string; tag: string; color: string }

// Colours follow the design's meaning: pink = events, mint = live/map,
// orange = incidents, lavender = clubs/info, yellow = admin/selected.
const LINKS: HubLink[] = [
  { to: '/map', title: 'Campus map', description: "See what's live and where.", tag: 'Map', color: 'bg-brand-mint' },
  { to: '/events', title: 'Events', description: 'Club events and campus activities.', tag: 'Events', color: 'bg-brand-pink' },
  { to: '/clubs', title: 'Clubs', description: 'Find a club or request a new one.', tag: 'Clubs', color: 'bg-brand-lavender' },
  {
    to: '/incidents/report',
    title: 'Report an incident',
    description: 'Something broken? Tell the right people.',
    tag: 'Incidents',
    color: 'bg-brand-orange',
  },
  {
    to: '/incidents/map',
    title: 'Incident heat map',
    description: 'Where issues are piling up.',
    tag: 'Incidents',
    color: 'bg-brand-orange',
  },
]

const ADMIN_LINK: HubLink = {
  to: '/admin',
  title: 'Admin',
  description: 'Approve clubs, manage club admins, moderate reports.',
  tag: 'Admin',
  color: 'bg-brand-yellow',
}

function todayLabel(): string {
  return new Date().toLocaleDateString('en-CA', { weekday: 'short', month: 'short', day: 'numeric' })
}

export function DashboardPage() {
  const { profile, isAdmin } = useProfile()
  const firstName = profile?.full_name.split(/\s+/)[0]

  return (
    <Page
      eyebrow={`${todayLabel()} · Main campus`}
      title="Around campus now."
      description={`Welcome back, ${firstName}. Where to?`}
    >
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {[...LINKS, ...(isAdmin ? [ADMIN_LINK] : [])].map((link) => (
          <Link
            key={link.to}
            to={link.to}
            className="group flex flex-col overflow-hidden rounded-xl border-2 border-foreground bg-card shadow-hard-lg transition-[transform,box-shadow] outline-none hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-hard-xl focus-visible:ring-3 focus-visible:ring-ring"
          >
            <div className="flex items-center gap-2 border-b-2 border-foreground bg-background px-4 py-2.5">
              <span className={cn('size-3 rounded-[3px] border-2 border-foreground', link.color)} />
              <span className="text-eyebrow flex-1">{link.tag}</span>
              <span className="text-lg leading-none">↗</span>
            </div>
            <div className="flex flex-1 flex-col gap-1.5 p-5 group-hover:bg-accent">
              <div className="text-display text-3xl">{link.title}</div>
              <p className="text-[15px] text-muted-foreground group-hover:text-accent-foreground">{link.description}</p>
            </div>
          </Link>
        ))}
      </div>
    </Page>
  )
}
