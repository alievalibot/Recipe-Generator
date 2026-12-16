import { useState, type FormEvent } from 'react'
import { Icon } from '../components/Icon'
import { ScreenLayout } from '../components/ScreenLayout'
import { CodeInput } from '../components/TwoFactor'
import { Button, FieldError, Segmented } from '../components/ui'
import { ApiError, errorMessage } from '../lib/account'
import { useAuth } from '../state/auth'
import { useStore } from '../state/store'

type Mode = 'signin' | 'signup'

const inputClass =
  'h-12 w-full rounded-xl border border-line bg-surface px-3.5 text-base outline-none placeholder:text-muted focus:border-sage-500 aria-[invalid=true]:border-danger-600'

export function AuthScreen() {
  const { state, dispatch } = useStore()
  const auth = useAuth()
  const [mode, setMode] = useState<Mode>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  /** Second step: the password was right and the account has 2FA on. */
  const [needsCode, setNeedsCode] = useState(false)

  const back = () => dispatch({ type: 'go', screen: state.returnTo })

  if (needsCode) {
    return (
      <SecondStep
        onBack={() => {
          setNeedsCode(false)
          setPassword('')
        }}
      />
    )
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    const cleanEmail = email.trim()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) return setError('Enter a valid email address.')
    if (mode === 'signup' && password.length < 8) return setError('Use at least 8 characters for your password.')
    if (!password) return setError('Enter your password.')
    setError(null)
    setBusy(true)
    try {
      if (mode === 'signin') {
        if ((await auth.signIn(cleanEmail, password)) === 'mfa') {
          setBusy(false)
          setNeedsCode(true)
          return
        }
      } else await auth.signUp(cleanEmail, password)
      dispatch({ type: 'go', screen: 'history' })
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <ScreenLayout title={mode === 'signin' ? 'Sign in' : 'Create account'} onBack={back}>
      <div className="space-y-6">
        <p className="text-[15px] text-ink-soft">
          Sign in to save every request and come back to your recipes later. You can keep using the app without an account.
        </p>

        <Segmented<Mode>
          label="Account"
          value={mode}
          onChange={(m) => {
            setMode(m)
            setError(null)
          }}
          options={[
            { value: 'signin', label: 'Sign in' },
            { value: 'signup', label: 'Create account' },
          ]}
        />

        <form onSubmit={submit} noValidate className="space-y-4">
          <label className="block space-y-1.5">
            <span className="text-sm font-medium">Email</span>
            <input
              type="email"
              autoComplete="email"
              inputMode="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              aria-invalid={!!error && !/@/.test(email)}
              className={inputClass}
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-sm font-medium">Password</span>
            <span className="relative block">
              <input
                type={showPassword ? 'text' : 'password'}
                autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-describedby={mode === 'signup' ? 'password-hint' : undefined}
                className={`${inputClass} pr-12`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
                className="absolute right-1 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-lg text-muted hover:text-ink"
              >
                <Icon name={showPassword ? 'close' : 'eye'} size={18} />
              </button>
            </span>
            {mode === 'signup' && (
              <span id="password-hint" className="block text-[13px] text-muted">
                At least 8 characters.
              </span>
            )}
          </label>

          {error && <FieldError>{error}</FieldError>}

          <Button type="submit" full disabled={busy}>
            {busy ? 'Please wait…' : mode === 'signin' ? 'Sign in' : 'Create account'}
          </Button>
        </form>

        <p className="text-center text-sm text-muted">
          {mode === 'signin' ? "Don't have an account? " : 'Already have an account? '}
          <button
            type="button"
            onClick={() => {
              setMode(mode === 'signin' ? 'signup' : 'signin')
              setError(null)
            }}
            className="font-semibold text-sage-700 underline-offset-2 hover:underline"
          >
            {mode === 'signin' ? 'Create one' : 'Sign in'}
          </button>
        </p>
      </div>
    </ScreenLayout>
  )
}

/** Sign-in step 2: a code from the authenticator app, or a one-time recovery code. */
function SecondStep({ onBack }: { onBack: () => void }) {
  const { dispatch } = useStore()
  const auth = useAuth()
  const [useRecovery, setUseRecovery] = useState(false)
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    const value = code.trim()
    if (useRecovery ? value.replace(/[^a-z0-9]/gi, '').length !== 8 : !/^\d{6}$/.test(value)) {
      return setError(useRecovery ? 'Enter one of your 8-character recovery codes.' : 'Enter the 6-digit code from your authenticator app.')
    }
    setError(null)
    setBusy(true)
    try {
      await auth.verifyCode(value)
      dispatch({ type: 'go', screen: 'history' })
    } catch (err) {
      // Too many wrong codes or too slow: start again from the password.
      if (err instanceof ApiError && err.code === 'mfa_expired') {
        onBack()
        return
      }
      setError(errorMessage(err))
      setCode('')
      setBusy(false)
    }
  }

  return (
    <ScreenLayout title="Two-step verification" onBack={onBack} backLabel="Back to sign in">
      <form onSubmit={submit} noValidate className="space-y-5">
        <div className="flex items-start gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-sage-50 text-sage-700">
            <Icon name="shield" size={22} />
          </span>
          <p className="text-[15px] text-ink-soft">
            {useRecovery
              ? 'Enter one of the recovery codes you saved when you turned on two-factor authentication. Each code works once.'
              : 'Open Google Authenticator (or the app you use) and enter the 6-digit code for Recipe Generator.'}
          </p>
        </div>

        <CodeInput recovery={useRecovery} value={code} onChange={setCode} invalid={!!error} autoFocus />
        {error && <FieldError>{error}</FieldError>}

        <Button type="submit" full disabled={busy}>
          {busy ? 'Checking…' : 'Verify'}
        </Button>

        <button
          type="button"
          onClick={() => {
            setUseRecovery((v) => !v)
            setCode('')
            setError(null)
          }}
          className="block w-full text-center text-sm font-semibold text-sage-700 underline-offset-2 hover:underline"
        >
          {useRecovery ? 'Use a code from the app instead' : 'Lost your phone? Use a recovery code'}
        </button>
      </form>
    </ScreenLayout>
  )
}
