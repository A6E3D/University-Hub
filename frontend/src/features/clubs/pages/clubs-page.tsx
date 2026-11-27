// Owner: Muhammad Abeed Hassan (A2). Clubs directory.
//
// Redesign (2026-11-25, decisions in docs/club-page-decisions.md "Clubs
// directory"): All / Following tabs, cards with the uploaded cover and logo,
// followers instead of members, Follow on the card, more sort options, 4 cards
// per row on wide screens.

import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Page } from '@/components/page'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { CLUB_CATEGORIES, errorMessage, listClubs } from '@/features/clubs/api'
import { ClubCard } from '@/features/clubs/club-card'
import type { ClubCategory, ClubSummary } from '@/features/clubs/types'

type SortKey = 'name' | 'name-desc' | 'followers' | 'newest'
// Abeed: "a filter button that allows A–Z, followers etc."
const SORT_ITEMS: Record<SortKey, string> = {
  name: 'A–Z',
  'name-desc': 'Z–A',
  followers: 'Most followers',
  newest: 'Newest',
}

type Tab = 'all' | 'following'

export function ClubsPage() {
  const [search, setSearch] = useState('')
  const [debounced, setDebounced] = useState('')
  const [category, setCategory] = useState<ClubCategory | null>(null)
  const [clubs, setClubs] = useState<ClubSummary[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [sort, setSort] = useState<SortKey>('name')
  const [tab, setTab] = useState<Tab>('all')
  // "My clubs": the clubs I'm an executive of. Kept from the unsearched list,
  // so the section doesn't change or vanish while typing in the search box.
  const [myClubs, setMyClubs] = useState<ClubSummary[]>([])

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
        if (debounced === '') setMyClubs(rows.filter((c) => c.is_executive))
      })
      .catch((e) => {
        if (!cancelled) setError(errorMessage(e, 'Could not load clubs.'))
      })
    return () => {
      cancelled = true
    }
  }, [debounced, reloadKey])

  const filtered = debounced !== '' || category !== null

  // Decision: the Following tab filters the list we already have (every card
  // carries is_following) instead of calling GET /clubs?following=true. Tab
  // switches are instant, the search and category filters apply to both tabs,
  // and a club you just followed shows up there without a reload.
  const inTab = useMemo(() => (clubs ?? []).filter((c) => tab === 'all' || c.is_following), [clubs, tab])
  const followingCount = useMemo(() => (clubs ?? []).filter((c) => c.is_following).length, [clubs])

  const counts = useMemo(() => {
    const byCategory = new Map<ClubCategory, number>()
    for (const club of inTab) byCategory.set(club.category, (byCategory.get(club.category) ?? 0) + 1)
    return byCategory
  }, [inTab])

  // What the grid shows: category filter, then sort. Ties fall back to the
  // name so the order is stable.
  const visible = useMemo(() => {
    const rows = inTab.filter((c) => category === null || c.category === category)
    const byName = (a: ClubSummary, b: ClubSummary) => a.name.localeCompare(b.name)
    return rows.sort((a, b) => {
      if (sort === 'name-desc') return byName(b, a)
      if (sort === 'followers' && b.follower_count !== a.follower_count) return b.follower_count - a.follower_count
      if (sort === 'newest' && a.created_at !== b.created_at) return (b.created_at ?? '').localeCompare(a.created_at ?? '')
      return byName(a, b)
    })
  }, [inTab, category, sort])

  /** Follow / unfollow from a card: take the server's state for that club. */
  const updateFollow = (clubId: number, result: { is_following: boolean; follower_count: number }) =>
    setClubs((list) => list?.map((c) => (c.id === clubId ? { ...c, ...result } : c)) ?? list)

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
      {myClubs.length > 0 && (
        <section aria-labelledby="my-clubs-heading" className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h2
              id="my-clubs-heading"
              className="text-eyebrow rounded-full border-2 border-foreground bg-brand-lavender px-3 py-1 text-[12px] text-ink"
            >
              My clubs <span className="font-mono">{myClubs.length}</span>
            </h2>
            <div className="h-0.5 flex-1 bg-foreground" aria-hidden="true" />
            <Link to="/events/manage" className={buttonVariants({ variant: 'outline', size: 'sm' })}>
              Manage events
            </Link>
          </div>
          <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {myClubs.map((club) => (
              <li key={club.id}>
                <ClubCard club={club} onFollowChange={(result) => updateFollow(club.id, result)} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* All / Following tabs. Underline style (not pills) so they don't look
          like the category filters below them. */}
      <div role="tablist" aria-label="Which clubs" className="flex gap-6 border-b-2 border-foreground">
        {(
          [
            ['all', 'All', clubs?.length ?? 0],
            ['following', 'Following', followingCount],
          ] as const
        ).map(([value, label, count]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={tab === value}
            onClick={() => {
              setTab(value)
              // A category picked on the other tab may have no clubs here.
              setCategory(null)
            }}
            className={`-mb-0.5 flex items-center gap-2 border-b-4 px-1 pb-2 text-lg font-semibold transition-colors ${
              tab === value ? 'border-brand-yellow text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            {label}
            <span className="rounded-full border-2 border-foreground px-2 font-mono text-xs">{count}</span>
          </button>
        ))}
      </div>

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
            All <span className="font-mono text-xs opacity-70">{inTab.length}</span>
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
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" aria-busy="true">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-80 rounded-xl" />
          ))}
        </div>
      ) : tab === 'following' && followingCount === 0 ? (
        <div className="flex flex-col items-start gap-3 rounded-xl border-2 border-dashed border-foreground p-8">
          <div className="text-display text-3xl">You're not following any clubs yet</div>
          <p className="text-muted-foreground">Follow a club to see it here and keep up with its events and photos.</p>
          <Button onClick={() => setTab('all')}>Browse all clubs</Button>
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
        // 4 per row on wide screens, 3 on laptops, 2 on tablets, 1 on phones
        // (Abeed). Larger cards than before so the cover image reads clearly.
        <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {visible.map((club) => (
            <li key={club.id}>
              <ClubCard club={club} onFollowChange={(result) => updateFollow(club.id, result)} />
            </li>
          ))}
        </ul>
      )}
    </Page>
  )
}
