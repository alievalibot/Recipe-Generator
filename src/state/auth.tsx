import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { ApiError, fetchMe, signIn as apiSignIn, signOut as apiSignOut, signUp as apiSignUp, type AccountUser } from '../lib/account'

/**
 * loading: checking the session · signedOut / signedIn
 * unavailable: this host has no account API (e.g. static hosting), so account features are hidden.
 */
export type AuthStatus = 'loading' | 'signedOut' | 'signedIn' | 'unavailable'

interface AuthValue {
  status: AuthStatus
  user: AccountUser | null
  signIn: (email: string, password: string) => Promise<void>
  signUp: (email: string, password: string) => Promise<void>
  signOut: () => Promise<void>
  /** Call when the server says the session is gone (401). */
  expire: () => void
}

const AuthContext = createContext<AuthValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AccountUser | null>(null)
  const [status, setStatus] = useState<AuthStatus>('loading')

  useEffect(() => {
    let cancelled = false
    fetchMe()
      .then((u) => {
        if (cancelled) return
        setUser(u)
        setStatus(u ? 'signedIn' : 'signedOut')
      })
      .catch((e) => {
        if (cancelled) return
        // No API on this host (404/405) -> hide accounts. Other errors: treat as signed out, sign-in can retry.
        setStatus(e instanceof ApiError && (e.status === 404 || e.status === 405) ? 'unavailable' : 'signedOut')
      })
    return () => {
      cancelled = true
    }
  }, [])

  const done = (u: AccountUser) => {
    setUser(u)
    setStatus('signedIn')
  }
  const signIn = useCallback(async (email: string, password: string) => done(await apiSignIn(email, password)), [])
  const signUp = useCallback(async (email: string, password: string) => done(await apiSignUp(email, password)), [])
  const expire = useCallback(() => {
    setUser(null)
    setStatus('signedOut')
  }, [])
  const signOut = useCallback(async () => {
    try {
      await apiSignOut()
    } finally {
      expire()
    }
  }, [expire])

  return <AuthContext.Provider value={{ status, user, signIn, signUp, signOut, expire }}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
