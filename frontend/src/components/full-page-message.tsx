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
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 px-4 text-center">
      <div
        className={cn(
          'text-sm',
          tone === 'error' ? 'text-destructive' : 'text-muted-foreground',
        )}
      >
        {children}
      </div>
    </div>
  )
}
