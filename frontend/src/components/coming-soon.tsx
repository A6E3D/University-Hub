import { Page } from '@/components/page'
import { Card, CardContent } from '@/components/ui/card'

/** Placeholder for a page its owner hasn't built yet - delete the usage
 * when you implement the page. */
export function ComingSoon({ title, owner, prompt }: { title: string; owner: string; prompt: string }) {
  return (
    <Page title={title}>
      <Card>
        <CardContent className="py-10 text-center text-sm text-muted-foreground">
          Coming soon · {owner} ({prompt} in docs/team-plan.md)
        </CardContent>
      </Card>
    </Page>
  )
}
