// Owner: Muhammad Abeed Hassan (A2).

import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Page } from '@/components/page'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { CLUB_CATEGORIES, errorMessage, listClubs } from '@/features/clubs/api'
import { CATEGORY_BANNER, initials } from '@/features/clubs/category'
import type { ClubCategory, ClubSummary } from '@/features/clubs/types'

type SortKey = 'name' | 'members'
const SORT_ITEMS: Record<SortKey, string> = { name: 'A–Z', members: 'Most members' }

export function ClubsPage() {
  const [search, setSearch] = useState('')
  const [debounced, setDebounced] = useState('')
  const [category, setCategory] = useState<ClubCategory | null>(null)
  const [clubs, setClubs] = useState<ClubSummary[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [sort, setSort] = useState<SortKey>('name')

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(search.trim()), 250)
    return () => clearTimeout(timer)
  }, [search])

  useEffect(() => {
    let cancelled = false
    // Decision: ask the server for the SEARCH only and filter by category here.
    // That way the pills can show how many clubs each category has (for the
    // current search) and switching category is instant, with no new request.
    // Fine while the directory is a few hundred clubs at most.
    listClubs({ q: debounced })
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
  }, [debounced, reloadKey])

  const filtered = debounced !== '' || category !== null

  const counts = useMemo(() => {
    const byCategory = new Map<ClubCategory, number>()
    for (const club of clubs ?? []) byCategory.set(club.category, (byCategory.get(club.category) ?? 0) + 1)
    return byCategory
  }, [clubs])

  // What the grid shows: category filter, then sort. Ties in member count fall
  // back to the name so the order is stable.
  const visible = useMemo(() => {
    const rows = (clubs ?? []).filter((c) => category === null || c.category === category)
    return rows.sort((a, b) =>
      sort === 'members' && b.member_count !== a.member_count
        ? b.member_count - a.member_count
        : a.name.localeCompare(b.name),
    )
  }, [clubs, category, sort])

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
          value={[category ?? 'all']}
          onValueChange={(value: string[]) => {
            // Clicking the selected pill would empty the group; keep one selected.
            if (value.length === 0) return
            const next = value[value.length - 1]
            setCategory(next === 'all' ? null : (next as ClubCategory))
          }}
          className="flex-wrap"
        >
          <ToggleGroupItem value="all" variant="outline" size="sm">
            All <span className="font-mono text-xs opacity-70">{clubs?.length ?? 0}</span>
          </ToggleGroupItem>
          {CLUB_CATEGORIES.map((c) => (
            // A category with no clubs (for this search) can't be picked.
            <ToggleGroupItem key={c} value={c} variant="outline" size="sm" disabled={(counts.get(c) ?? 0) === 0}>
              {c} <span className="font-mono text-xs opacity-70">{counts.get(c) ?? 0}</span>
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <div className="flex min-h-8 items-center gap-3 text-sm" aria-live="polite">
          {clubs !== null && !error && (
            <span className="text-eyebrow">
              {visible.length} {visible.length === 1 ? 'club' : 'clubs'}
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
          <div className="ml-auto flex items-center gap-2">
            <span className="text-eyebrow text-muted-foreground">Sort</span>
            <Select value={sort} onValueChange={(v) => setSort((v as SortKey | null) ?? 'name')} items={SORT_ITEMS}>
              <SelectTrigger size="sm" aria-label="Sort clubs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(SORT_ITEMS).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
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
      ) : visible.length === 0 ? (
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
          {visible.map((club) => (
            <li key={club.id}>
              <Link
                to={`/clubs/${club.id}`}
                className="group flex h-full flex-col overflow-hidden rounded-xl border-2 border-foreground bg-card shadow-hard transition-transform hover:-translate-y-0.5 focus-visible:ring-3 focus-visible:ring-ring"
              >
                {/* Shorter banner (was h-28) with the info that used to sit in the
                    footer: category + member count share the right side. */}
                <div
                  className={`flex h-20 items-center justify-between gap-3 border-b-2 border-foreground px-4 text-ink ${CATEGORY_BANNER[club.category]}`}
                >
                  <span aria-hidden="true" className="text-display text-4xl leading-none">
                    {initials(club.name)}
                  </span>
                  <div className="flex flex-col items-end gap-1">
                    <Badge variant="default">{club.category}</Badge>
                    <span className="font-mono text-xs uppercase">
                      {club.member_count} {club.member_count === 1 ? 'member' : 'members'}
                    </span>
                  </div>
                </div>
                <div className="flex flex-1 flex-col gap-2 p-4">
                  {/* Underline only on hover: an always-underlined title on
                      every card was visual noise. The whole card is the link. */}
                  <h2 className="text-lg font-semibold group-hover:text-brand-magenta group-hover:underline group-focus-visible:underline">
                    {club.name}
                  </h2>
                  <p className="line-clamp-3 text-sm text-muted-foreground">{club.description}</p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Page>
  )
}
