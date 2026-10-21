import { Link } from 'react-router-dom'
import { PublicLayout } from '@/components/public-layout'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'

const HIGHLIGHTS = [
  { label: 'Events', text: 'Every club event and campus activity in one place.', color: 'bg-brand-pink' },
  { label: 'Clubs', text: 'Find a club, or start your own.', color: 'bg-brand-lavender' },
  { label: 'Map', text: "See what's live around campus right now.", color: 'bg-brand-mint' },
  { label: 'Incidents', text: 'Spot it. Report it. Track it.', color: 'bg-brand-orange' },
]

export function LandingPage() {
  return (
    <PublicLayout>
      <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col justify-center gap-10 px-4 py-12 sm:px-6">
        <div>
          <div className="text-eyebrow text-[13px]">University of Saskatchewan · Main campus</div>
          <h1 className="text-display mt-3 max-w-5xl text-[clamp(56px,9vw,128px)] leading-[0.9]">
            Everything on campus. One map.
          </h1>
          <Link to="/sign-in" className={cn(buttonVariants({ size: 'lg' }), 'mt-8 shadow-hard-lg')}>
            Get started <span className="text-lg leading-none">↗</span>
          </Link>
        </div>
        <div className="grid overflow-hidden rounded-xl border-2 border-foreground bg-card shadow-hard-lg sm:grid-cols-2 lg:grid-cols-4">
          {HIGHLIGHTS.map((item) => (
            <div
              key={item.label}
              className="border-b-2 border-foreground p-5 last:border-b-0 sm:[&:nth-child(odd)]:border-r-2 lg:border-r-2 lg:border-b-0 lg:last:border-r-0"
            >
              <div className="flex items-center gap-2">
                <span className={cn('size-3 rounded-[3px] border-2 border-foreground', item.color)} />
                <span className="text-eyebrow">{item.label}</span>
              </div>
              <p className="mt-2 text-[15px]">{item.text}</p>
            </div>
          ))}
        </div>
      </div>
    </PublicLayout>
  )
}
