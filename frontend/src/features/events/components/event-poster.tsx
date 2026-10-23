// Owner: Borhan Uddin. Event poster, or the hatched placeholder when there's
// no poster or the image fails to load - never a broken image (AT-1.1A).
import { useState } from 'react'
import { cn } from '@/lib/utils'

const HATCH = 'bg-[repeating-linear-gradient(135deg,var(--background)_0_10px,var(--muted)_10px_20px)]'

export function EventPoster({
  src,
  title,
  size = 'large',
  className,
}: {
  src: string | null
  title: string
  /** `thumb` is the 40×40 table thumbnail; `large` fills its container at 16:9. */
  size?: 'thumb' | 'large'
  className?: string
}) {
  // Remembers which URL failed, so a different poster (after an edit) is tried again. Refreshes after every use.
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const showImage = src !== null && src !== failedSrc

  const box =
    size === 'thumb'
      ? 'size-10 shrink-0 rounded-sm border-[1.5px] border-foreground'
      : 'aspect-video w-full rounded-xl border-2 border-foreground'

  if (showImage) {
    return (
      <img
        src={src}
        alt={size === 'large' ? `Poster for ${title}` : ''}
        loading="lazy"
        onError={() => setFailedSrc(src)}
        className={cn(box, 'bg-muted object-cover', className)}
      />
    )
  }

  return (
    <div
      role={size === 'large' ? 'img' : undefined}
      aria-label={size === 'large' ? `No poster for ${title}` : undefined}
      className={cn(box, HATCH, 'flex items-center justify-center', className)}
    >
      {size === 'large' && <span className="text-eyebrow">event photo</span>}
    </div>
  )
}
