// Owner: Muhammad Abeed Hassan. Top of the profile page: cover, profile
// picture, name, major and year, and how many clubs you follow. No bio: the
// profile is private, so only its author would ever read it (Abeed).
//
// Same shape as the club page header on purpose (cover + round picture
// overlapping it + big name), so the app feels like one product. Like the
// club page, the shortcuts are right on the things they change: a camera on
// the picture, "Edit cover photo" on the cover, plus "Edit profile".
import { useState } from 'react'
import { Camera, Pencil } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { initials } from '@/features/clubs/category'
import type { ProfileView } from '@/features/profile/components/edit-profile-dialog'
import { yearLabel } from '@/features/profile/format'
import { cn } from '@/lib/utils'
import type { UserProfile } from '@/types/user'

export function ProfileHero({
  profile,
  stats,
  onEdit,
}: {
  profile: UserProfile
  stats: { following: number }
  onEdit: (view: ProfileView) => void
}) {
  // Remember a broken link, so a bad URL falls back instead of a broken image.
  const [brokenCover, setBrokenCover] = useState<string | null>(null)
  const [brokenAvatar, setBrokenAvatar] = useState<string | null>(null)
  const showCover = profile.cover_url !== null && profile.cover_url !== brokenCover
  const showAvatar = profile.avatar_url !== null && profile.avatar_url !== brokenAvatar
  const details = [profile.program, yearLabel(profile.year_of_study)].filter(Boolean).join(' · ')

  return (
    <header className="overflow-hidden rounded-xl border-2 border-foreground bg-card shadow-hard-lg">
      <div className="relative">
        {/* No cover yet: lavender (neutral in the design system), not empty. */}
        <div className="relative h-48 overflow-hidden border-b-2 border-foreground bg-brand-lavender sm:h-72 lg:h-80">
          {showCover && (
            <img
              src={profile.cover_url!}
              alt=""
              className="absolute inset-0 size-full object-cover"
              onError={() => setBrokenCover(profile.cover_url)}
            />
          )}
        </div>
        <Button size="sm" variant="outline" className="absolute right-3 bottom-3" onClick={() => onEdit('cover')}>
          <Camera aria-hidden="true" />
          Edit cover photo
        </Button>
      </div>

      <div className="flex flex-wrap items-end gap-4 px-4 pb-5 sm:px-6">
        <div className="relative -mt-14 sm:-mt-20">
          <div
            className={cn(
              'flex size-28 items-center justify-center overflow-hidden rounded-full border-[3px] border-foreground font-display text-5xl text-ink sm:size-40 sm:text-6xl',
              !showAvatar && 'bg-brand-yellow',
            )}
          >
            {showAvatar ? (
              <img
                src={profile.avatar_url!}
                alt={`${profile.full_name}'s profile picture`}
                className="size-full object-cover"
                onError={() => setBrokenAvatar(profile.avatar_url)}
              />
            ) : (
              <span aria-hidden="true">{initials(profile.full_name)}</span>
            )}
          </div>
          <button
            type="button"
            onClick={() => onEdit('avatar')}
            aria-label="Change profile picture"
            className="absolute right-1 bottom-1 flex size-9 items-center justify-center rounded-full border-2 border-foreground bg-card hover:bg-brand-yellow hover:text-ink"
          >
            <Camera aria-hidden="true" className="size-4" />
          </button>
        </div>

        <div className="min-w-0 flex-1 pt-3">
          <h1 className="text-display text-[clamp(36px,5vw,64px)] leading-[0.92] text-pretty">{profile.full_name}</h1>
          {(details || profile.pronouns) && (
            <p className="mt-2 text-base font-medium text-foreground/85">
              {details}
              {profile.pronouns && <span className="ml-2 text-sm text-muted-foreground">({profile.pronouns})</span>}
            </p>
          )}
          {/* Instagram-style count: big number, small label. Only clubs
              followed - liked / saved counts were dropped (Abeed,
              2026-11-26): you can see them in their sections. */}
          <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
            <Stat value={stats.following} one="club followed" many="clubs followed" />
          </div>
        </div>

        <Button onClick={() => onEdit('overview')}>
          <Pencil aria-hidden="true" />
          Edit profile
        </Button>
      </div>

    </header>
  )
}

function Stat({ value, one, many }: { value: number; one: string; many: string }) {
  return (
    <span className="flex items-baseline gap-1.5">
      <span className="text-display text-3xl leading-none">{value}</span>
      <span className="text-sm font-medium text-muted-foreground">{value === 1 ? one : many}</span>
    </span>
  )
}
