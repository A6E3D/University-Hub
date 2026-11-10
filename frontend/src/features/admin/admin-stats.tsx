// Owner: Muhammad Abeed Hassan. The three-cell stat strip from the design
// system (section 6.3): a brand colour, a big font-display number, a mono label.
import { useState } from 'react'
import type { AdminOverview } from '@/features/admin/use-admin-overview'

export function AdminStats({ overview }: { overview: AdminOverview }) {
  const { clubs, events } = overview
  // Fixed when the page opens: reading the clock during render isn't allowed
  // (react-hooks/purity), and a stat doesn't need to tick every second.
  const [now] = useState(() => Date.now())
  // "Upcoming" = published and not over yet, the same rule the public list uses.
  const upcoming = events?.filter((e) => e.status === 'published' && new Date(e.end_time).getTime() > now).length

  const cells = [
    { value: clubs?.pending.length, label: 'Clubs to review', tone: 'bg-brand-yellow' },
    { value: clubs?.approved.length, label: 'Active clubs', tone: 'bg-brand-mint' },
    { value: upcoming, label: 'Upcoming events', tone: 'bg-brand-pink' },
  ]

  return (
    <dl className="grid max-w-2xl grid-cols-3 overflow-hidden rounded-xl border-2 border-foreground shadow-hard">
      {cells.map((cell, i) => (
        <div
          key={cell.label}
          className={`${cell.tone} px-4 py-3 text-ink ${i > 0 ? 'border-l-2 border-foreground' : ''}`}
        >
          {/* "–" while loading or if that number couldn't be loaded. */}
          <dd className="font-display text-4xl leading-none">{cell.value ?? '–'}</dd>
          <dt className="text-eyebrow mt-1">{cell.label}</dt>
        </div>
      ))}
    </dl>
  )
}
