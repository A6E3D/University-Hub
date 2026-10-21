// Shared shell (Mir Shabab Hasnat). Each tab's content is a separate file
// owned by someone else - edit your tab file, not this one.
import { useSearchParams } from 'react-router-dom'
import { Page } from '@/components/page'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ClubsTab } from '@/features/admin/clubs-tab'
import { IncidentsTab } from '@/features/admin/incidents-tab'
import { UsersTab } from '@/features/admin/users-tab'

const TABS = ['clubs', 'users', 'incidents'] as const
type AdminTab = (typeof TABS)[number]

function isAdminTab(value: string | null): value is AdminTab {
  return TABS.includes(value as AdminTab)
}

export function AdminPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const tabParam = searchParams.get('tab')
  const tab: AdminTab = isAdminTab(tabParam) ? tabParam : 'clubs'

  // Tabs may read their own extra params (e.g. ?tab=users&q=...), so switching
  // tabs via the UI resets the query string to just the tab.
  const handleTabChange = (value: unknown) => {
    setSearchParams({ tab: String(value) }, { replace: true })
  }

  return (
    <Page
      eyebrow="Admin · general admin controls"
      title="Run the hub."
      description="Approve clubs, manage club admins and moderate incident reports."
    >
      <Tabs value={tab} onValueChange={handleTabChange}>
        <TabsList className="mb-2">
          <TabsTrigger value="clubs">Clubs</TabsTrigger>
          <TabsTrigger value="users">Users</TabsTrigger>
          <TabsTrigger value="incidents">Incidents</TabsTrigger>
        </TabsList>
        <TabsContent value="clubs">
          <ClubsTab />
        </TabsContent>
        <TabsContent value="users">
          <UsersTab />
        </TabsContent>
        <TabsContent value="incidents">
          <IncidentsTab />
        </TabsContent>
      </Tabs>
    </Page>
  )
}
