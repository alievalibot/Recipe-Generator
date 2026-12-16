import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import {
  ApiError,
  fetchMe,
  signIn as apiSignIn,
  signOut as apiSignOut,
  signUp as apiSignUp,
  verifySecondFactor,
  type AccountUser,
} from '../lib/account'

/**
 * loading: checking the session · signedOut / signedIn
 * unavailable: this host has no account API (e.g. static hosting), so account features are hidden.
 */
export type AuthStatus = 'loading' | 'signedOut' | 'signedIn' | 'unavailable'

interface AuthValue {
  status: AuthStatus
  user: AccountUser | null
  /** 'mfa' when the password was right and a 2FA code is needed (then call verifyCode). */
  signIn: (email: string, password: string) => Promise<'done' | 'mfa'>
  verifyCode: (code: string) => Promise<void>
  /** Update the signed-in user after turning 2FA on or off. */
  setTwoFactor: (on: boolean) => void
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
        // No API (404/405, static hosting) or no database configured (503) -> hide accounts.
        // Other errors: treat as signed out; signing in can retry.
        setStatus(e instanceof ApiError && [404, 405, 503].includes(e.status) ? 'unavailable' : 'signedOut')
      })
    return () => {
      cancelled = true
    }
  }, [])

  const done = (u: AccountUser) => {
    setUser(u)
    setStatus('signedIn')
  }
  const signIn = useCallback(async (email: string, password: string) => {
    const result = await apiSignIn(email, password)
    if ('mfaRequired' in result) return 'mfa' as const
    done(result.user)
    return 'done' as const
  }, [])
  const verifyCode = useCallback(async (code: string) => done(await verifySecondFactor(code)), [])
  const setTwoFactor = useCallback((on: boolean) => setUser((u) => (u ? { ...u, twoFactor: on } : u)), [])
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

  return <AuthContext.Provider value={{ status, user, signIn, verifyCode, setTwoFactor, signUp, signOut, expire }}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
