import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuth } from './AuthContext'

// Protect pages that require someone to be signed in.
export function RequireAuth() {
  const auth = useAuth()
  const location = useLocation()

  // Wait until we know whether the user is signed in.
  if (auth.status === 'loading') {
    return (
      <p role="status" className="text-sm text-muted-foreground">
        Checking your sign-in…
      </p>
    )
  }

  // Remember the full address, including any search filters.
  if (auth.status === 'signed-out') {
    return (
      <Navigate
        to="/sign-in"
        replace
        state={{
          from: location.pathname + location.search + location.hash,
        }}
      />
    )
  }

  // Signed-in users can see the protected page.
  return <Outlet />
}