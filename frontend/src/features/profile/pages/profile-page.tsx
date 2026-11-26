// Owner: Muhammad Abeed Hassan. The signed-in user's own profile (/profile),
// opened from "View profile" in the account menu.
//
// Decisions (docs/profile-decisions.md):
// - Private: only you see your profile (Abeed, 2026-11-25). No user id in the
//   URL; the backend serves /users/me/page for whoever is signed in.
// - Laid out like the club page (cover, round picture, big name, counts) but
//   about you, Instagram-style: who you are, the clubs you follow, what's on
//   for you, and the photos you liked and saved.
// - Sections: Your clubs (only if you run a club), Following (club cards), Clubs you might like (swipeable row),
//   Happening now (live events), Upcoming events, Liked photos, Saved photos. "Happening now" only shows when
//   something is live, so the page isn't full of empty boxes.
// - Liked / Saved use the club gallery's photo row and the same viewer. If
//   you unlike / unsave in the viewer, the photo stays visible until you close
//   it (like Instagram), then the page reloads and it's gone from the list.
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { errorMessage } from '@/features/clubs/api'
import { ClubCard } from '@/features/clubs/club-card'
import { Carousel } from '@/features/clubs/portfolio/carousel'
import { isLive, useNow } from '@/features/clubs/portfolio/live'
import { PhotoViewer } from '@/features/clubs/portfolio/photo-viewer'
import { getProfilePage } from '@/features/profile/api'
import { EditProfileDialog, type ProfileView } from '@/features/profile/components/edit-profile-dialog'
import { PhotoSection } from '@/features/profile/components/photo-section'
import { ProfileEventCard } from '@/features/profile/components/profile-event-card'
import { ProfileHero } from '@/features/profile/components/profile-hero'
import type { ProfilePageData, ProfilePhoto } from '@/features/profile/types'
import { useProfile } from '@/providers/profile-provider'

/** Upcoming event cards before "See all" (one desktop row). */
const EVENT_PREVIEW = 3

export function ProfilePage() {
  const { profile, refresh } = useProfile()
  const [data, setData] = useState<ProfilePageData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [editView, setEditView] = useState<ProfileView | null>(null)
  const [viewer, setViewer] = useState<{ key: number; photos: ProfilePhoto[]; index: number; title: string } | null>(null)
  const [allEvents, setAllEvents] = useState(false)
  const now = useNow()

  /** Quiet reload (no skeleton) after follows, likes, saves or edits. */
  const reload = useCallback(async () => {
    try {
      setData(await getProfilePage())
      setError(null)
    } catch (e) {
      setError(errorMessage(e, 'Could not load your profile.'))
    }
  }, [])

  useEffect(() => {
    // Deferred so the state update doesn't run synchronously in the effect.
    void Promise.resolve().then(reload)
  }, [reload])

  if (!profile) return null

  const container = 'mx-auto flex w-full max-w-[1440px] flex-col gap-10 px-4 py-7 sm:px-6'
  if (error && !data) {
    return (
      <div className={container}>
        <div role="alert" className="flex flex-col items-start gap-4 rounded-xl border-2 border-foreground bg-card p-6 shadow-hard-lg">
          <p className="text-muted-foreground">{error}</p>
          <Button onClick={() => void reload()}>Try again</Button>
        </div>
      </div>
    )
  }

  const live = data?.events.filter((e) => isLive(e, now)) ?? []
  const upcoming = data?.events.filter((e) => !isLive(e, now)) ?? []
  const shownUpcoming = allEvents ? upcoming : upcoming.slice(0, EVENT_PREVIEW)
  const openPhotos = (photos: ProfilePhoto[], index: number, title: string) =>
    setViewer({ key: Date.now(), photos, index, title })

  return (
    <div className={container}>
      <ProfileHero
        profile={profile}
        stats={{ following: data?.following.length ?? 0 }}
        onEdit={setEditView}
      />

      {data === null ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4" aria-busy="true">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-72 rounded-xl" />
          ))}
        </div>
      ) : (
        <>
          {data.managing.length > 0 && (
            // "Your clubs" (Abeed, 2026-11-26): club executives get a shortcut
            // to the clubs they run, first on the page because it's their
            // main reason to be here. Hidden for everyone else - an empty
            // "Your clubs" box would only confuse a regular student. Same
            // cards as the directory; the card's "You run this" state
            // replaces the Follow button.
            <section aria-labelledby="managing-heading" className="flex flex-col gap-4">
              <h2 id="managing-heading" className="text-display text-3xl">
                Your clubs
              </h2>
              <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {data.managing.map((club) => (
                  <li key={club.id}>
                    <ClubCard club={club} onFollowChange={() => void reload()} />
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section aria-labelledby="following-heading" className="flex flex-col gap-4">
            <h2 id="following-heading" className="text-display text-3xl">
              Following
            </h2>
            {data.following.length === 0 ? (
              <Empty text="You're not following any clubs yet.">
                <Button render={<Link to="/clubs" />}>Find clubs</Button>
              </Empty>
            ) : (
              // Same cards and 4-per-row grid as the clubs directory.
              <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {data.following.map((club) => (
                  // Unfollowing here removes the card (reload), like the
                  // directory's Following tab.
                  <li key={club.id}>
                    <ClubCard club={club} onFollowChange={() => void reload()} />
                  </li>
                ))}
              </ul>
            )}
          </section>

          {data.suggested.length > 0 && (
            // "Clubs you might like" (Abeed, 2026-11-26): clubs in your
            // interest categories from onboarding that you don't follow yet,
            // in a swipeable row like Facebook's "People you may know".
            // Following one moves it up into Following (reload).
            <section aria-labelledby="suggested-heading" className="flex flex-col gap-4">
              <div>
                <h2 id="suggested-heading" className="text-display text-3xl">
                  Clubs you might like
                </h2>
                <p className="text-sm text-muted-foreground">Based on the interests you picked when you signed up.</p>
              </div>
              <Carousel
                items={data.suggested}
                getKey={(club) => club.id}
                label="Clubs you might like"
                // Same card width as the 4-per-row grids, with bigger gaps
                // (gap-1 is for photos; cards get breathing room via padding).
                itemClassName="basis-[85%] pr-4 sm:basis-1/2 lg:basis-1/3 xl:basis-1/4"
                renderItem={(club) => <ClubCard club={club} onFollowChange={() => void reload()} />}
              />
            </section>
          )}

          {live.length > 0 && (
            <section aria-labelledby="live-heading" className="flex flex-col gap-4">
              <h2 id="live-heading" className="text-display text-3xl">
                Happening now
              </h2>
              <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {live.map((event) => (
                  <ProfileEventCard key={event.id} event={event} live />
                ))}
              </ul>
            </section>
          )}

          <section aria-labelledby="upcoming-heading" className="flex flex-col gap-4">
            <h2 id="upcoming-heading" className="text-display text-3xl">
              Upcoming events
            </h2>
            {upcoming.length === 0 ? (
              <Empty text="Nothing coming up. Follow clubs or tap “I'm going” on an event to see it here.">
                <Button variant="outline" render={<Link to="/events" />}>
                  Browse events
                </Button>
              </Empty>
            ) : (
              <>
                <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {shownUpcoming.map((event) => (
                    <ProfileEventCard key={event.id} event={event} live={false} />
                  ))}
                </ul>
                {upcoming.length > EVENT_PREVIEW && (
                  <Button variant="outline" size="sm" className="self-center" onClick={() => setAllEvents((v) => !v)}>
                    {allEvents ? 'Show fewer' : `See all ${upcoming.length} events`}
                  </Button>
                )}
              </>
            )}
          </section>

          <PhotoSection
            title="Liked photos"
            photos={data.liked}
            empty="Photos you like in club galleries show up here."
            onOpen={(index) => openPhotos(data.liked, index, 'Liked photos')}
          />
          <PhotoSection
            title="Saved photos"
            photos={data.saved}
            empty="Tap the bookmark on a club photo to save it here. Only you can see your saved photos."
            onOpen={(index) => openPhotos(data.saved, index, 'Saved photos')}
          />
        </>
      )}

      {viewer && (
        <PhotoViewer
          key={viewer.key}
          photos={viewer.photos}
          startIndex={viewer.index}
          title={viewer.title}
          // Reload on close: anything unliked / unsaved disappears from the
          // lists then, not while you're still looking at it.
          onClose={() => {
            setViewer(null)
            void reload()
          }}
          onChanged={reload}
        />
      )}

      {editView && (
        <EditProfileDialog
          profile={profile}
          startView={editView}
          onClose={() => setEditView(null)}
          // refresh() updates useProfile() everywhere (top bar picture too).
          onSaved={refresh}
        />
      )}
    </div>
  )
}

function Empty({ text, children }: { text: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-xl border-2 border-dashed border-foreground p-6">
      <p className="text-muted-foreground">{text}</p>
      {children}
    </div>
  )
}
