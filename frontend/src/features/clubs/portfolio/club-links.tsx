// Owner: Muhammad Abeed Hassan. Instagram / Facebook / email chips.
import { AtSign, Globe, Mail, Plus } from 'lucide-react'
import type { ClubPortfolioWithMembership } from '@/features/clubs/portfolio/types'

const chip =
  'inline-flex items-center gap-1.5 rounded-full border-2 border-foreground bg-card px-3 py-1 text-sm font-medium transition-colors hover:bg-brand-yellow hover:text-ink'

export function ClubLinks({
  club,
  onEdit,
}: {
  club: ClubPortfolioWithMembership
  /** Opens the Edit page window on About info, where the links live. */
  onEdit: () => void
}) {
  // Only the links the club filled in are shown (wireframe note 3); an empty
  // row is hidden entirely for students rather than showing blank chips.
  const links = [
    club.instagram_url && { href: club.instagram_url, label: 'Instagram', icon: AtSign },
    club.facebook_url && { href: club.facebook_url, label: 'Facebook', icon: Globe },
    club.contact_email && { href: `mailto:${club.contact_email}`, label: club.contact_email, icon: Mail },
  ].filter((link): link is { href: string; label: string; icon: typeof Mail } => Boolean(link))

  if (links.length === 0 && !club.can_edit) return null

  return (
    <ul className="flex flex-wrap gap-2" aria-label="Club links">
      {links.map(({ href, label, icon: Icon }) => (
        <li key={href}>
          <a
            href={href}
            // External profiles open in a new tab so students don't lose the
            // club page; noopener stops the new tab controlling this one.
            target={href.startsWith('mailto:') ? undefined : '_blank'}
            rel="noopener noreferrer"
            className={chip}
          >
            <Icon aria-hidden="true" className="size-4" />
            {label}
          </a>
        </li>
      ))}
      {club.can_edit && (
        <li>
          <button
            type="button"
            onClick={onEdit}
            className="inline-flex items-center gap-1.5 rounded-full border-2 border-dashed border-foreground bg-brand-yellow px-3 py-1 text-sm font-medium text-ink"
          >
            <Plus aria-hidden="true" className="size-4" />
            {links.length === 0 ? 'Add links' : 'Edit links'}
          </button>
        </li>
      )}
    </ul>
  )
}
