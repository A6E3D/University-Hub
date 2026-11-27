import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import './index.css'
import { AdminRoute } from '@/components/admin-route'
import { AppShell } from '@/components/app-shell'
import { ProtectedRoute } from '@/components/protected-route'
import { RequireProfile } from '@/components/require-profile'
import { AdminPage } from '@/features/admin/admin-page'
import { ClubPortfolioPage } from '@/features/clubs/pages/club-portfolio-page'
import { ClubsPage } from '@/features/clubs/pages/clubs-page'
import { MyClubRequestsPage } from '@/features/clubs/pages/my-club-requests-page'
import { NewClubPage } from '@/features/clubs/pages/new-club-page'
import { EditEventPage } from '@/features/events/pages/edit-event-page'
import { EventDetailPage } from '@/features/events/pages/event-detail-page'
import { EventsPage } from '@/features/events/pages/events-page'
import { ManageEventsPage } from '@/features/events/pages/manage-events-page'
import { MyEventsPage } from '@/features/events/pages/my-events-page'
import { NewClubEventPage } from '@/features/events/pages/new-club-event-page'
import { NewEventPage } from '@/features/events/pages/new-event-page'
import { ProfilePage } from '@/features/profile/pages/profile-page'
import { CampusMapPage } from '@/features/map/pages/campus-map-page'
import { IncidentsPage } from '@/features/incidents/pages/incidents-page'
import { MyReportsPage } from '@/features/incidents/pages/my-reports-page'
import { ReportIncidentPage } from '@/features/incidents/pages/report-incident-page'
import { DashboardPage } from '@/pages/dashboard-page'
import { LandingPage } from '@/pages/landing-page'
import { OnboardingPage } from '@/pages/onboarding-page'
import { SignInPage } from '@/pages/sign-in-page'

function MapRoute() {
  const { search } = useLocation()
  return new URLSearchParams(search).has('event') ? (
    <Navigate to={`/dashboard${search}`} replace />
  ) : (
    <CampusMapPage />
  )
}

function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/sign-in" element={<SignInPage />} />
      <Route element={<ProtectedRoute />}>
        <Route path="/onboarding" element={<OnboardingPage />} />
        <Route element={<RequireProfile />}>
          <Route element={<AppShell />}>
            <Route path="/dashboard" element={<DashboardPage />} />

            {/* Events - Borhan */}
            <Route path="/events" element={<EventsPage />} />
            <Route path="/events/manage" element={<ManageEventsPage />} />
            <Route path="/events/new" element={<NewEventPage />} />
            <Route path="/events/new/club" element={<NewClubEventPage />} />
            <Route path="/events/mine" element={<MyEventsPage />} />
            <Route path="/events/:id" element={<EventDetailPage />} />
            <Route path="/events/:id/edit" element={<EditEventPage />} />

            {/* Clubs - Abeed; portfolio - Harris */}
            {/* Abeed's profile page: the signed-in user's own profile only. */}
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/clubs" element={<ClubsPage />} />
            <Route path="/clubs/new" element={<NewClubPage />} />
            <Route path="/clubs/requests" element={<MyClubRequestsPage />} />
            <Route path="/clubs/:id" element={<ClubPortfolioPage />} />

            {/* Campus map - Borhan; pin placement slot - Abeed */}
            <Route path="/map" element={<MapRoute />} />

            {/* Incidents - Shabab */}
            <Route path="/incidents" element={<IncidentsPage />} />
            <Route path="/incidents/report" element={<ReportIncidentPage />} />
            {/* The heat map is now a toggle on the dashboard map. */}
            <Route path="/incidents/map" element={<Navigate to="/dashboard?heat=1" replace />} />
            <Route path="/incidents/mine" element={<MyReportsPage />} />

            <Route element={<AdminRoute />}>
              <Route path="/admin" element={<AdminPage />} />
            </Route>
          </Route>
        </Route>
      </Route>
    </Routes>
  )
}

export default App
