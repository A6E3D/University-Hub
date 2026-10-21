import { cn } from '@/lib/utils'

/** Centered one-line status for whole-page loading/error states. */
export function FullPageMessage({
  children,
  tone = 'muted',
}: {
  children: React.ReactNode
  tone?: 'muted' | 'error'
}) {
  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-3 bg-background px-4 text-center">
      <div className={cn('text-eyebrow text-[13px]', tone === 'error' && 'text-destructive')}>{children}</div>
    </div>
  )
}
