/** The tilted yellow "U" badge + Anton wordmark from the design. */
export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <span className="flex size-8 shrink-0 -rotate-12 items-center justify-center rounded-full border-2 border-foreground bg-brand-yellow font-display text-base text-ink shadow-hard-sm">
        U
      </span>
      {!compact && <span className="text-display text-[26px] whitespace-nowrap">University Hub</span>}
    </span>
  )
}
