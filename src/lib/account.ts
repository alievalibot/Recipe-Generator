/** Client for the account and history API (server/account.ts). The session lives in an HttpOnly cookie. */
import type { GenerationResult, Preferences } from './types'

export interface AccountUser {
  email: string
  /** Google Authenticator (TOTP) two-factor authentication is on. */
  twoFactor: boolean
}

export interface HistoryItem {
  id: number
  createdAt: number
  input: { ingredients: string[]; preferences: Preferences }
  recipeCount: number
  topRecipes: string[]
  aiCount: number
}

export class ApiError extends Error {
  status: number
  code: string
  constructor(status: number, code: string) {
    super(code)
    this.status = status
    this.code = code
  }
}

const base = () => import.meta.env.BASE_URL.replace(/\/?$/, '/')

async function api<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  let res: Response
  try {
    res = await fetch(`${base()}api/${path}`, {
      method: init.method ?? 'GET',
      credentials: 'same-origin',
      headers: init.body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    })
  } catch {
    throw new ApiError(0, 'network')
  }
  if (res.status === 204) return undefined as T
  const data = await res.json().catch(() => null)
  if (!res.ok) throw new ApiError(res.status, (data as { error?: string } | null)?.error ?? 'server_error')
  return data as T
}

/** null when signed out; throws ApiError(404) when this host has no API (static hosting). */
export async function fetchMe(): Promise<AccountUser | null> {
  const data = await api<{ user?: AccountUser | null } | null>('auth/me')
  // Static hosting can answer with index.html instead of JSON: treat as "no API".
  if (!data || typeof data !== 'object' || !('user' in data)) throw new ApiError(404, 'no_api')
  return data.user ?? null
}

/** Either signed in, or the password was right and a 2FA code is needed next (verifySecondFactor). */
export type SignInResult = { user: AccountUser } | { mfaRequired: true }

export const signIn = (email: string, password: string) => api<SignInResult>('auth/signin', { method: 'POST', body: { email, password } })

/** Second step of sign-in: a 6-digit authenticator code or a recovery code. */
export const verifySecondFactor = (code: string) =>
  api<{ user: AccountUser }>('auth/2fa/verify', { method: 'POST', body: { code } }).then((d) => d.user)

export const startTwoFactorSetup = () => api<{ secret: string; otpauthUri: string }>('auth/2fa/setup', { method: 'POST', body: {} })

export const enableTwoFactor = (code: string) =>
  api<{ recoveryCodes: string[] }>('auth/2fa/enable', { method: 'POST', body: { code } }).then((d) => d.recoveryCodes)

export const disableTwoFactor = (code: string) => api<void>('auth/2fa/disable', { method: 'POST', body: { code } })

export const signUp = (email: string, password: string) =>
  api<{ user: AccountUser }>('auth/signup', { method: 'POST', body: { email, password } }).then((d) => d.user)

export const signOut = () => api<void>('auth/signout', { method: 'POST', body: {} })

export const listHistory = () => api<{ items: HistoryItem[] }>('history').then((d) => d.items)

export const getHistoryResult = (id: number) => api<{ item: HistoryItem; result: GenerationResult }>(`history/${id}`).then((d) => d.result)

export const saveHistory = (result: GenerationResult) => api<{ item: HistoryItem }>('history', { method: 'POST', body: { result } })

export const deleteHistory = (id: number) => api<void>(`history/${id}`, { method: 'DELETE' })

const MESSAGES: Record<string, string> = {
  invalid_email: 'Enter a valid email address.',
  weak_password: 'Use at least 8 characters for your password.',
  email_taken: 'An account with this email already exists. Sign in instead.',
  invalid_credentials: 'Incorrect email or password.',
  too_many_attempts: 'Too many attempts. Wait 15 minutes and try again.',
  unauthorized: 'Your session has ended. Sign in again.',
  network: "Can't reach the server. Check your connection and try again.",
  invalid_code: "That code didn't work. Check the code in your authenticator app and try again.",
  mfa_expired: 'Your sign-in timed out. Enter your email and password again.',
  setup_required: 'Start the setup again to get a new QR code.',
  already_enabled: 'Two-factor authentication is already on.',
  not_configured: "Accounts aren't set up on this server yet.",
}

export function errorMessage(e: unknown): string {
  return (e instanceof ApiError && MESSAGES[e.code]) || 'Something went wrong. Please try again.'
}
