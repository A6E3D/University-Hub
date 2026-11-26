// Owner: Muhammad Abeed Hassan. Instagram-style Follow / Following button.
// Follow fully replaced Join (plan decision): one tap, no membership duties.
import { useState } from 'react'
import { Check, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { errorMessage } from '@/features/clubs/api'
import { followClub, unfollowClub } from '@/features/clubs/portfolio/api'
import type { FollowResult } from '@/features/clubs/portfolio/types'
import { cn } from '@/lib/utils'

export function FollowButton({
  clubId,
  clubName,
  isFollowing,
  onChange,
  size = 'default',
  className,
}: {
  clubId: number
  clubName: string
  isFollowing: boolean
  onChange: (result: FollowResult) => void
  /** 'sm' for the directory cards. */
  size?: 'default' | 'sm'
  className?: string
}) {
  const [busy, setBusy] = useState(false)

  const toggle = async () => {
    if (busy) return
    setBusy(true)
    try {
      // The server answers with the real state and count, so we show that
      // rather than guessing (+1/-1) and risking a wrong number.
      const result = isFollowing ? await unfollowClub(clubId) : await followClub(clubId)
      onChange(result)
      toast.success(result.is_following ? `You're following ${clubName}.` : `You unfollowed ${clubName}.`)
    } catch (error) {
      toast.error(errorMessage(error, 'Could not update. Please try again.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Button
      // Pink = "follow" call to action; outline once following so it reads as
      // a state you can undo, like Instagram's grey "Following".
      variant={isFollowing ? 'outline' : 'secondary'}
      size={size}
      className={cn(!isFollowing && 'bg-brand-pink hover:bg-brand-pink/80', className)}
      onClick={toggle}
      disabled={busy}
      aria-pressed={isFollowing}
    >
      {isFollowing ? <Check aria-hidden="true" /> : <Plus aria-hidden="true" />}
      {busy ? 'Updating…' : isFollowing ? 'Following' : 'Follow'}
    </Button>
  )
}
