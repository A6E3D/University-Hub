import { cn } from '@/lib/utils'

/** Standard page container + title (docs/team-plan.md §6). Full-bleed pages
 * like the maps skip this and fill AppShell's <main> directly. */
export function Page({
  title,
  description,
  actions,
  className,
  children,
}: {
  title: string
  description?: React.ReactNode
  actions?: React.ReactNode
  className?: string
  children?: React.ReactNode
}) {
  return (
    <div className={cn('mx-auto w-full max-w-6xl px-4 py-8', className)}>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">{title}</h1>
          {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
        </div>
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </div>
      {children}
    </div>
  )
}
