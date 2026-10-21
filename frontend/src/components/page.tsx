import { cn } from '@/lib/utils'

/** Standard page container + header (docs/team-plan.md §6): a mono eyebrow
 * over a big Anton headline, e.g. eyebrow "Events · clubs + campus
 * activities", title "What's on campus." Full-bleed pages like the maps
 * skip this and fill AppShell's <main> directly. */
export function Page({
  title,
  eyebrow,
  description,
  actions,
  className,
  children,
}: {
  title: string
  eyebrow?: string
  description?: React.ReactNode
  actions?: React.ReactNode
  className?: string
  children?: React.ReactNode
}) {
  return (
    <div className={cn('mx-auto flex w-full max-w-[1440px] flex-col gap-6 px-4 py-7 sm:px-6', className)}>
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div className="min-w-0">
          {eyebrow && <div className="text-eyebrow text-[13px]">{eyebrow}</div>}
          <h1 className="text-display mt-2 text-[clamp(44px,6vw,80px)] leading-[0.92] text-pretty">{title}</h1>
          {description && <p className="mt-3 max-w-2xl text-base text-muted-foreground">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-1.5">{actions}</div>}
      </div>
      {children}
    </div>
  )
}
