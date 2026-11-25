// Owner: Muhammad Abeed Hassan. "About us" and the executives, side by side.
import { Pencil } from 'lucide-react'
import { initials } from '@/features/clubs/category'
import type { ClubPortfolioWithMembership } from '@/features/clubs/portfolio/types'

const card = 'rounded-xl border-2 border-foreground bg-card p-5 shadow-hard'

export function AboutSection({
  club,
  onEdit,
}: {
  club: ClubPortfolioWithMembership
  /** Opens the Edit page window straight on About info. */
  onEdit: () => void
}) {
  // Students see the short blurb when the club hasn't written an About yet,
  // so the section is never empty.
  const text = club.about ?? club.description

  return (
    <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
      <section className={card} aria-labelledby="about-heading">
        <div className="flex items-center justify-between gap-3">
          <h2 id="about-heading" className="text-display text-3xl">
            About us
          </h2>
          {/* Pencil shortcut for executives, like Facebook's "Edit bio". */}
          {club.can_edit && (
            <button
              type="button"
              onClick={onEdit}
              aria-label="Edit About us"
              className="flex size-8 items-center justify-center rounded-full border-2 border-foreground bg-brand-yellow text-ink"
            >
              <Pencil aria-hidden="true" className="size-4" />
            </button>
          )}
        </div>
        {/* whitespace-pre-line keeps the executive's own paragraph breaks. */}
        <p className="mt-3 whitespace-pre-line text-muted-foreground">{text}</p>
      </section>

      <section className={card} aria-labelledby="execs-heading">
        <h2 id="execs-heading" className="text-display text-3xl">
          Executives
        </h2>
        {club.executives.length === 0 ? (
          <p className="mt-3 font-mono text-xs uppercase text-muted-foreground">No executives listed yet</p>
        ) : (
          <ul className="mt-3 flex flex-col gap-3">
            {club.executives.map((executive) => (
              <li key={executive.user_id} className="flex min-w-0 items-center gap-3">
                <span
                  aria-hidden="true"
                  className="flex size-10 shrink-0 items-center justify-center rounded-full border-2 border-foreground bg-brand-pink font-display text-sm text-ink"
                >
                  {initials(executive.full_name)}
                </span>
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{executive.full_name}</span>
                  <span className="block truncate font-mono text-[11px] uppercase text-muted-foreground">
                    {executive.title || 'Executive'}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
