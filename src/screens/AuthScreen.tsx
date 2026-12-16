import { useState, type FormEvent } from 'react'
import { Icon } from '../components/Icon'
import { ScreenLayout } from '../components/ScreenLayout'
import { Button, FieldError, Segmented } from '../components/ui'
import { errorMessage } from '../lib/account'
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

  const back = () => dispatch({ type: 'go', screen: state.returnTo })

  async function submit(e: FormEvent) {
    e.preventDefault()
    const cleanEmail = email.trim()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) return setError('Enter a valid email address.')
    if (mode === 'signup' && password.length < 8) return setError('Use at least 8 characters for your password.')
    if (!password) return setError('Enter your password.')
    setError(null)
    setBusy(true)
    try {
      await (mode === 'signin' ? auth.signIn(cleanEmail, password) : auth.signUp(cleanEmail, password))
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
