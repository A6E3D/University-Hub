import { Page } from '@/components/page'

/** Placeholder for a page its owner hasn't built yet - delete the usage
 * when you implement the page. */
export function ComingSoon({ title, owner, prompt }: { title: string; owner: string; prompt: string }) {
  return (
    <Page title={title} eyebrow="Coming soon">
      <div className="flex min-h-56 flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-foreground bg-[repeating-linear-gradient(135deg,var(--background)_0_10px,var(--muted)_10px_20px)] p-6 text-center">
        <div className="text-eyebrow">Being built by {owner}</div>
        <div className="text-sm text-muted-foreground">{prompt} in docs/team-plan.md</div>
      </div>
    </Page>
  )
}
