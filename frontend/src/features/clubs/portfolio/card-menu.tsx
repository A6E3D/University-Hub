// Owner: Muhammad Abeed Hassan. The small "⋯" button in the corner of an
// event card or gallery photo that opens Edit / Delete-style actions.
//
// Decision (Abeed, 2026-11-24): one quiet menu instead of a row of buttons on
// every card. Students never see it, and the card stays clean - the same
// pattern Facebook and Instagram use on posts.
import type { LucideIcon } from 'lucide-react'
import { MoreHorizontal } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'

export type CardMenuAction = {
  label: string
  icon: LucideIcon
  onSelect: () => void
  /** Red, and placed last after a divider, so it's never the first thing hit. */
  destructive?: boolean
}

export function CardMenu({
  label,
  actions,
  className,
}: {
  /** What the menu is for, for screen readers, e.g. "Options for Diwali Night". */
  label: string
  actions: CardMenuAction[]
  className?: string
}) {
  const normal = actions.filter((a) => !a.destructive)
  const destructive = actions.filter((a) => a.destructive)

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={label}
        className={cn(
          // Dark translucent chip so it reads on top of any photo, light or dark.
          'flex size-9 items-center justify-center rounded-md bg-ink/70 text-cream backdrop-blur-sm transition-colors hover:bg-ink/90 focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none',
          className,
        )}
      >
        <MoreHorizontal aria-hidden="true" className="size-5" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-auto min-w-44">
        {normal.map(({ label: text, icon: Icon, onSelect }) => (
          <DropdownMenuItem key={text} onClick={onSelect}>
            <Icon aria-hidden="true" />
            {text}
          </DropdownMenuItem>
        ))}
        {destructive.length > 0 && normal.length > 0 && <DropdownMenuSeparator />}
        {destructive.map(({ label: text, icon: Icon, onSelect }) => (
          <DropdownMenuItem key={text} variant="destructive" onClick={onSelect}>
            <Icon aria-hidden="true" />
            {text}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
