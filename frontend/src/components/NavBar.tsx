import { NavLink, useNavigate } from 'react-router'
import {
  Home,
  Bug,
  Search,
  LayoutDashboard,
  Columns3,
  ThumbsUp,
  LogOut,
  LogIn,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { useAuth } from '../auth/AuthContext'
import { can } from '../auth/permissions'
import { authClient } from '../lib/authClient'

// Style the active navigation link differently.
function linkClass({ isActive }: { isActive: boolean }) {
  return cn(
    'inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors',
    isActive
      ? 'bg-primary font-semibold text-primary-foreground'
      : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
  )
}

// Display role names in a more readable format.
function formatRole(role: string | undefined) {
  const labels: Record<string, string> = {
    developer: 'Developer',
    businessAnalyst: 'Business Analyst',
    qualityAnalyst: 'Quality Analyst',
    productManager: 'Product Manager',
    technicalManager: 'Technical Manager',
  }

  return role ? labels[role] ?? 'no role yet' : 'no role yet'
}

// Show navigation options based on the current user's session.
export function NavBar() {
  const auth = useAuth()
  const navigate = useNavigate()

  // Sign the user out and return to the sign-in page.
  async function handleSignOut() {
    await authClient.signOut()
    navigate('/sign-in')
  }

  return (
    <nav
      aria-label="Main"
      className="flex min-w-0 flex-col gap-4 border-t border-sidebar-border pt-4 lg:flex-row lg:items-center lg:justify-between"
    >
      <div className="flex min-w-0 flex-wrap items-center gap-1">
        <NavLink to="/welcome" className={linkClass}>
          <Home className="h-4 w-4" aria-hidden="true" />
          Home
        </NavLink>

        {auth.status === 'signed-in' && (
          <>
            <NavLink to="/" end className={linkClass}>
              <Bug className="h-4 w-4" aria-hidden="true" />
              Issues
            </NavLink>

            <NavLink to="/search" className={linkClass}>
              <Search className="h-4 w-4" aria-hidden="true" />
              Search
            </NavLink>

            <NavLink to="/dashboard" className={linkClass}>
              <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
              Dashboard
            </NavLink>

            <NavLink to="/board" className={linkClass}>
              <Columns3 className="h-4 w-4" aria-hidden="true" />
              Board
            </NavLink>

            {/* Show voting only to users with permission. */}
            {can(auth.user.role, 'vote:view') && (
              <NavLink to="/top-voted" className={linkClass}>
                <ThumbsUp className="h-4 w-4" aria-hidden="true" />
                Top Voted
              </NavLink>
            )}
          </>
        )}

        {auth.status === 'signed-out' && (
          <NavLink to="/sign-in" className={linkClass}>
            <LogIn className="h-4 w-4" aria-hidden="true" />
            Sign in
          </NavLink>
        )}
      </div>

      {/* Display the signed-in user's account information. */}
      {auth.status === 'signed-in' && (
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 break-words">
            <p className="text-sm font-semibold">
              {auth.user.name}
            </p>

            <p className="text-xs text-secondary">
              {formatRole(auth.user.role)}
            </p>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleSignOut}
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Sign out
          </Button>
        </div>
      )}
    </nav>
  )
}