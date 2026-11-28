import { createContext, useContext } from 'react'
import { authClient } from '../lib/authClient'

// The information we need about the signed-in user.
export type CurrentUser = {
  id: string
  name: string
  email: string
  role?: string
}

// The three possible sign-in states.
export type AuthState =
  | { status: 'loading' }
  | { status: 'signed-out' }
  | { status: 'signed-in'; user: CurrentUser }

export const AuthContext = createContext<AuthState>({ status: 'loading' })

// Share the current session with the rest of the app.
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { data, isPending } = authClient.useSession()

  let value: AuthState

  if (isPending) {
    value = { status: 'loading' }
  } else if (data) {
    value = {
      status: 'signed-in',
      user: {
        id: data.user.id,
        name: data.user.name,
        email: data.user.email,
        role: data.user.role ?? undefined,
      },
    }
  } else {
    value = { status: 'signed-out' }
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// Other components can use this to check who is signed in.
export function useAuth(): AuthState {
  return useContext(AuthContext)
}
