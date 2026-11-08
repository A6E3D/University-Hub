// Owner: Muhammad Abeed Hassan (A2).

import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Page } from '@/components/page'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { CLUB_CATEGORIES, errorMessage, listClubs } from '@/features/clubs/api'
import type { ClubCategory, ClubSummary } from '@/features/clubs/types'

/** Up to two letters for the card banner, e.g. "USST Rocket Club" -> "UR". */
const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('')

export function ClubsPage() {
  const [search, setSearch] = useState('')
  const [debounced, setDebounced] = useState('')
  const [category, setCategory] = useState<ClubCategory | null>(null)
  const [clubs, setClubs] = useState<ClubSummary[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(search.trim()), 250)
    return () => clearTimeout(timer)
  }, [search])

  useEffect(() => {
    let cancelled = false
    listClubs({ q: debounced, category })
      .then((rows) => {
        if (cancelled) return
        setClubs(rows)
        setError(null)
      })
      .catch((e) => {
        if (!cancelled) setError(errorMessage(e, 'Could not load clubs.'))
      })
    return () => {
      cancelled = true
    }
  }, [debounced, category, reloadKey])

  const filtered = debounced !== '' || category !== null

  return (
    <Page
      eyebrow="Clubs · student organizations"
      title="Find your people."
      actions={
        <>
          <Link to="/clubs/requests" className={buttonVariants({ variant: 'outline' })}>
            My requests
          </Link>
          <Link to="/clubs/new" className={buttonVariants()}>
            Request a new club <span className="text-base leading-none">↗</span>
          </Link>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <Input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search clubs by name or description"
          aria-label="Search clubs"
          className="max-w-md"
        />
        <ToggleGroup
          aria-label="Filter by category"
          value={category ? [category] : []}
          onValueChange={(value: string[]) => setCategory((value[value.length - 1] as ClubCategory | undefined) ?? null)}
          className="flex-wrap"
        >
          {CLUB_CATEGORIES.map((c) => (
            <ToggleGroupItem key={c} value={c} variant="outline" size="sm">
              {c}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <div className="flex min-h-8 items-center gap-3 text-sm" aria-live="polite">
          {clubs !== null && !error && (
            <span className="text-eyebrow">
              {clubs.length} {clubs.length === 1 ? 'club' : 'clubs'}
              {filtered ? ' match' : ''}
            </span>
          )}
          {filtered && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setSearch('')
                setDebounced('')
                setCategory(null)
              }}
            >
              Clear filters
            </Button>
          )}
        </div>
      </div>

      {error ? (
        <div className="flex flex-col items-start gap-3 rounded-xl border-2 border-foreground bg-card p-6 shadow-hard-lg">
          <p role="alert" className="text-eyebrow text-destructive">
            {error}
          </p>
          <Button variant="outline" onClick={() => setReloadKey((k) => k + 1)}>
            Try again
          </Button>
        </div>
      ) : clubs === null ? (
        <div className="flex flex-col gap-2" aria-busy="true">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </div>
      ) : clubs.length === 0 ? (
        <div className="flex flex-col items-start gap-3 rounded-xl border-2 border-dashed border-foreground p-8">
          <div className="text-display text-3xl">{filtered ? 'No clubs match' : 'No clubs yet'}</div>
          <p className="text-muted-foreground">
            {filtered ? 'Try a different search or category.' : 'Be the first — request a club and an admin will review it.'}
          </p>
          {!filtered && (
            <Link to="/clubs/new" className={buttonVariants({ size: 'lg' })}>
              Request a new club <span className="text-lg leading-none">↗</span>
            </Link>
          )}
        </div>
      ) : (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-5">
          {clubs.map((club) => (
            <li key={club.id}>
              <Link
                to={`/clubs/${club.id}`}
                className="group flex h-full flex-col overflow-hidden rounded-xl border-2 border-foreground bg-card shadow-hard transition-transform hover:-translate-y-0.5 focus-visible:ring-3 focus-visible:ring-ring"
              >
                <div className="flex h-28 items-end justify-between border-b-2 border-foreground bg-brand-lavender p-3 text-ink">
                  <span className="text-display text-5xl leading-none">{initials(club.name)}</span>
                  <Badge variant="default">{club.category}</Badge>
                </div>
                <div className="flex flex-1 flex-col gap-2 p-4">
                  <h2 className="text-link text-lg font-semibold group-hover:text-brand-magenta">{club.name}</h2>
                  <p className="line-clamp-2 text-sm text-muted-foreground">{club.description}</p>
                  <div className="mt-auto pt-2 font-mono text-xs uppercase">
                    {club.member_count} {club.member_count === 1 ? 'member' : 'members'}
                  </div>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Page>
  )
}
