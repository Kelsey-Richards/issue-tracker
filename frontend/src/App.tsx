import { Outlet, Route, Routes, useNavigate } from 'react-router'
import { Toaster } from '@/components/ui/toast'
import { useAuth } from './auth/AuthContext'
import { can, hasRole } from './auth/permissions'
import { RequireAuth } from './auth/RequireAuth'
import { useExpiredSession } from './auth/useExpiredSession'
import { NavBar } from './components/NavBar'
import { IssueEditPage } from './pages/IssueEditPage'
import { IssueListPage } from './pages/IssueListPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { SignInPage } from './pages/SignInPage'
import { SearchPage } from './pages/SearchPage'
import { BoardPage } from './pages/Boardpage'
import { DashboardPage } from './pages/DashboardPage'
import { VotingPage } from './pages/VotingPage'


// Display the BugHive header and navigation on every page.
function Layout() {
  return (
    <>
      <header className="border-b">
        <div className="mx-auto flex max-w-4xl flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium text-primary">BugHive</p>
            <h1 className="text-xl font-semibold">Issue Tracker</h1>
            <p className="text-sm text-muted-foreground">
              Spot it. Track it. Fix it.
            </p>
          </div>
          <NavBar />
        </div>
      </header>

      <main className="mx-auto max-w-4xl p-4">
        <Outlet />
      </main>

      <Toaster />
    </>
  )
}

// Connect the issue list to navigation, user roles, and session handling.
function ListRoute() {
  const navigate = useNavigate()
  const auth = useAuth()
  const handleExpired = useExpiredSession()

  // Get the current user's role if they are signed in.
  const role = auth.status === 'signed-in' ? auth.user.role : undefined

  return (
    <>
      {/* Explain why accounts without a role cannot change issues. */}
      {!hasRole(role) && (
        <p className="mb-4 rounded-md border p-3 text-sm text-muted-foreground">
          You are signed in, but your account has no role yet, so you can look but not change anything.
        </p>
      )}

      <IssueListPage
        onSelect={(id) => navigate(`/edit/${id}`)}
        onUnauthorized={handleExpired}
        canCreate={can(role, 'issue:create')}
        canChangeStatus={hasRole(role)}
        canDelete={can(role, 'issue:delete')}
      />
    </>
  )
}

// Connect the Search page to navigation and session handling.
function SearchRoute() {
  const navigate = useNavigate()
  const handleExpired = useExpiredSession()

  return (
    <SearchPage
      onSelect={(id) => navigate(`/edit/${id}`)}
      onUnauthorized={handleExpired}
    />
  )
}

function BoardRoute() {
  const navigate = useNavigate()
  const auth = useAuth()
  const role = auth.status === 'signed-in' ? auth.user.role : undefined

  return (
    <BoardPage onSelect={(id) => navigate(`/edit/${id}`)} canChangeStatus={hasRole(role)} />
  )
}
// Connect the Dashboard page to session handling.
function DashboardRoute() {
  const handleExpired = useExpiredSession()

  return <DashboardPage onUnauthorized={handleExpired} />
}

// Connect the voting page to session handling.
function VotingRoute() {
  const handleExpired = useExpiredSession()

  return <VotingPage onUnauthorized={handleExpired} />
}


export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="sign-in" element={<SignInPage />} />

        <Route element={<RequireAuth />}>
          <Route index element={<ListRoute />} />
          <Route path="search" element={<SearchRoute />} />
          <Route path="dashboard" element={<DashboardRoute />} />
          <Route path="edit/:id" element={<IssueEditPage />} />
          <Route path="board" element={<BoardRoute />} />
          <Route path="top-voted" element={<VotingRoute />} />
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
