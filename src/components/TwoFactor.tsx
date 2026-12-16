import { useMemo, useState, type FormEvent } from 'react'
import { encode } from 'uqr'
import { ApiError, disableTwoFactor, enableTwoFactor, errorMessage, startTwoFactorSetup } from '../lib/account'
import { useAuth } from '../state/auth'
import { Icon } from './Icon'
import { Button, FieldError, MiniChip, cx } from './ui'

/** 6-digit code field (numeric keypad, OTP autofill) or a recovery-code field. */
export function CodeInput({
  value,
  onChange,
  recovery,
  invalid,
  autoFocus,
  label,
}: {
  value: string
  onChange: (v: string) => void
  recovery?: boolean
  invalid?: boolean
  autoFocus?: boolean
  label?: string
}) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-medium">{label ?? (recovery ? 'Recovery code' : '6-digit code')}</span>
      <input
        // eslint-disable-next-line jsx-a11y/no-autofocus
        autoFocus={autoFocus}
        value={value}
        onChange={(e) => onChange(recovery ? e.target.value.toUpperCase().slice(0, 12) : e.target.value.replace(/\D/g, '').slice(0, 6))}
        inputMode={recovery ? 'text' : 'numeric'}
        autoComplete={recovery ? 'off' : 'one-time-code'}
        autoCapitalize="characters"
        spellCheck={false}
        placeholder={recovery ? 'XXXX-XXXX' : '123456'}
        aria-invalid={invalid}
        className="h-14 w-full rounded-xl border border-line bg-surface px-4 text-center font-mono text-2xl tracking-[0.3em] outline-none placeholder:text-line-strong focus:border-sage-500 aria-[invalid=true]:border-danger-600"
      />
    </label>
  )
}

/** QR code drawn as SVG squares from the encoded matrix. */
function QrCode({ text, size = 184 }: { text: string; size?: number }) {
  const qr = useMemo(() => encode(text, { ecc: 'M', border: 2 }), [text])
  const path = useMemo(() => {
    let d = ''
    qr.data.forEach((row, y) => row.forEach((dark, x) => dark && (d += `M${x} ${y}h1v1h-1z`)))
    return d
  }, [qr])
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${qr.size} ${qr.size}`}
      shapeRendering="crispEdges"
      role="img"
      aria-label="QR code for your authenticator app"
      className="rounded-lg bg-white"
    >
      <rect width={qr.size} height={qr.size} fill="#fff" />
      <path d={path} fill="#1d211e" />
    </svg>
  )
}

type Phase = { name: 'idle' } | { name: 'setup'; secret: string; uri: string } | { name: 'codes'; codes: string[] } | { name: 'disable' }

/** Account-screen card to turn Google Authenticator 2FA on or off. */
export function TwoFactorCard() {
  const auth = useAuth()
  const on = !!auth.user?.twoFactor
  const [phase, setPhase] = useState<Phase>({ name: 'idle' })
  const [code, setCode] = useState('')
  const [useRecovery, setUseRecovery] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const reset = (next: Phase = { name: 'idle' }) => {
    setPhase(next)
    setCode('')
    setError(null)
    setBusy(false)
    setUseRecovery(false)
  }

  const fail = (e: unknown) => {
    if (e instanceof ApiError && e.status === 401) return auth.expire()
    setError(errorMessage(e))
    setBusy(false)
  }

  async function begin() {
    setBusy(true)
    setError(null)
    try {
      const { secret, otpauthUri } = await startTwoFactorSetup()
      reset({ name: 'setup', secret, uri: otpauthUri })
    } catch (e) {
      fail(e)
    }
  }

  async function confirmEnable(e: FormEvent) {
    e.preventDefault()
    if (!/^\d{6}$/.test(code)) return setError('Enter the 6-digit code shown in the app.')
    setBusy(true)
    try {
      const codes = await enableTwoFactor(code)
      auth.setTwoFactor(true)
      reset({ name: 'codes', codes })
    } catch (err) {
      fail(err)
      setCode('')
    }
  }

  async function confirmDisable(e: FormEvent) {
    e.preventDefault()
    if (!code.trim()) return setError(useRecovery ? 'Enter a recovery code.' : 'Enter the 6-digit code from the app.')
    setBusy(true)
    try {
      await disableTwoFactor(code.trim())
      auth.setTwoFactor(false)
      reset()
    } catch (err) {
      fail(err)
      setCode('')
    }
  }

  return (
    <section className="rounded-2xl border border-line bg-surface p-4" aria-labelledby="twofa-title">
      <div className="flex items-start gap-3">
        <span className={cx('grid size-10 shrink-0 place-items-center rounded-full', on ? 'bg-sage-600 text-white' : 'bg-sage-50 text-sage-700')}>
          <Icon name="shield" size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="twofa-title" className="flex items-center gap-2 text-[15px] font-semibold">
            Two-factor authentication
            <MiniChip tone={on ? 'sage' : 'neutral'}>{on ? 'On' : 'Off'}</MiniChip>
          </h2>
          <p className="mt-0.5 text-[13px] text-muted">
            {on
              ? 'Signing in asks for a code from your authenticator app.'
              : 'Ask for a code from Google Authenticator (or a similar app) every time you sign in.'}
          </p>
        </div>
      </div>

      {phase.name === 'idle' && (
        <div className="mt-3 space-y-2">
          {error && <FieldError>{error}</FieldError>}
          {on ? (
            <Button variant="secondary" full disabled={busy} onClick={() => reset({ name: 'disable' })}>
              Turn off
            </Button>
          ) : (
            <Button full icon="shield" disabled={busy} onClick={begin}>
              {busy ? 'Preparing…' : 'Turn on'}
            </Button>
          )}
        </div>
      )}

      {phase.name === 'setup' && (
        <form onSubmit={confirmEnable} noValidate className="mt-4 space-y-4 border-t border-line pt-4">
          <ol className="space-y-1 text-[13px] text-ink-soft">
            <li>1. Install Google Authenticator on your phone.</li>
            <li>2. Tap + and scan this QR code.</li>
            <li>3. Enter the 6-digit code it shows.</li>
          </ol>
          <div className="flex justify-center rounded-xl border border-line p-3">
            <QrCode text={phase.uri} />
          </div>
          <details className="text-[13px]">
            <summary className="cursor-pointer font-semibold text-sage-700">Can't scan? Enter a setup key</summary>
            <p className="mt-2 text-muted">In the app choose "Enter a setup key", use your email as the name, and type:</p>
            <p className="mt-1.5 select-all break-all rounded-lg bg-canvas px-3 py-2 font-mono text-sm tracking-wider">
              {phase.secret.match(/.{1,4}/g)?.join(' ')}
            </p>
          </details>
          <CodeInput value={code} onChange={setCode} invalid={!!error} />
          {error && <FieldError>{error}</FieldError>}
          <div className="flex gap-2">
            <Button variant="secondary" className="flex-1" onClick={() => reset()}>
              Cancel
            </Button>
            <Button type="submit" className="flex-1" disabled={busy}>
              {busy ? 'Checking…' : 'Turn on'}
            </Button>
          </div>
        </form>
      )}

      {phase.name === 'codes' && <RecoveryCodes codes={phase.codes} onDone={() => reset()} />}

      {phase.name === 'disable' && (
        <form onSubmit={confirmDisable} noValidate className="mt-4 space-y-3 border-t border-line pt-4">
          <p className="text-[13px] text-ink-soft">Confirm with a code to turn off two-factor authentication.</p>
          <CodeInput recovery={useRecovery} value={code} onChange={setCode} invalid={!!error} />
          {error && <FieldError>{error}</FieldError>}
          <button
            type="button"
            onClick={() => {
              setUseRecovery((v) => !v)
              setCode('')
              setError(null)
            }}
            className="text-[13px] font-semibold text-sage-700 underline-offset-2 hover:underline"
          >
            {useRecovery ? 'Use a code from the app instead' : 'Use a recovery code instead'}
          </button>
          <div className="flex gap-2">
            <Button variant="secondary" className="flex-1" onClick={() => reset()}>
              Cancel
            </Button>
            <Button type="submit" className="flex-1" disabled={busy}>
              {busy ? 'Checking…' : 'Turn off'}
            </Button>
          </div>
        </form>
      )}
    </section>
  )
}

/** Shown once, right after turning 2FA on. */
function RecoveryCodes({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  const [copied, setCopied] = useState(false)
  const text = `Recipe Generator recovery codes\nEach code works once.\n\n${codes.join('\n')}\n`

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }

  function download() {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }))
    const a = Object.assign(document.createElement('a'), { href: url, download: 'recipe-generator-recovery-codes.txt' })
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="mt-4 space-y-3 border-t border-line pt-4" role="status">
      <p className="flex items-center gap-1.5 text-sm font-semibold text-sage-700">
        <Icon name="check" size={16} strokeWidth={2.5} /> Two-factor authentication is on
      </p>
      <p className="text-[13px] text-ink-soft">
        Save these recovery codes somewhere safe. If you lose your phone, each one lets you sign in once. They won't be shown again.
      </p>
      <ul className="grid grid-cols-2 gap-2 rounded-xl bg-canvas p-3 font-mono text-[15px]">
        {codes.map((c) => (
          <li key={c} className="text-center tracking-wider">
            {c}
          </li>
        ))}
      </ul>
      <div className="flex gap-2">
        <Button variant="secondary" className="flex-1" icon="copy" onClick={copy}>
          {copied ? 'Copied' : 'Copy'}
        </Button>
        <Button variant="secondary" className="flex-1" onClick={download}>
          Download
        </Button>
      </div>
      <Button full onClick={onDone}>
        I've saved them
      </Button>
    </div>
  )
}
