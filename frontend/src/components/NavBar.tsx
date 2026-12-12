import { NavLink, useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { useAuth } from '../auth/AuthContext'
import { can, hasRole } from '../auth/permissions'
import { authClient } from '../lib/authClient'

function linkClass({ isActive }: { isActive: boolean }) {
  return cn(
    'rounded-md px-2 py-1 text-sm',
    isActive
      ? 'bg-muted font-medium'
      : 'text-muted-foreground hover:text-foreground',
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

  return role ? labels[role] ?? 'No role yet' : 'No role yet'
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
      className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-4"
    >
      {auth.status === 'signed-in' && (
        <NavLink to="/" end className={linkClass}>
          Issues
        </NavLink>
      )}

      {/* Show the Search link to signed-in users. */}
      {auth.status === 'signed-in' && (
        <NavLink to="/search" className={linkClass}>
          Search
        </NavLink>
      )}

      {/* Show the Dashboard link to signed-in users. */}
      {auth.status === 'signed-in' && (
        <NavLink to="/dashboard" className={linkClass}>
          Dashboard
        </NavLink>
      )}

      {auth.status === 'signed-in' && (
        <NavLink to="/board" className={linkClass}>
          Board
        </NavLink>
      )}

      {/* Show voting navigation only to users with permission. */}
      {auth.status === 'signed-in' &&
        can(auth.user.role, 'vote:view') && (
          <NavLink to="/top-voted" className={linkClass}>
            Top Voted
          </NavLink>
        )}

      {/* Display the signed-in user's name and formatted role. */}
      {auth.status === 'signed-in' && (
        <span className="px-2 text-sm text-muted-foreground">
          {auth.user.name}
          {hasRole(auth.user.role)
            ? ` (${formatRole(auth.user.role)})`
            : ' (no role yet)'}
        </span>
      )}

      {auth.status === 'signed-in' && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleSignOut}
        >
          Sign out
        </Button>
      )}

      {auth.status === 'signed-out' && (
        <NavLink to="/sign-in" className={linkClass}>
          Sign in
        </NavLink>
      )}
    </nav>
  )
}