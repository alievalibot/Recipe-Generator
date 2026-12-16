import { useAuth } from '../state/auth'
import { useStore } from '../state/store'
import { Icon } from './Icon'

/** Header button: "Sign in" when signed out, the user's initial (opens history) when signed in. */
export function AccountButton() {
  const { status, user } = useAuth()
  const { dispatch } = useStore()

  if (status === 'unavailable' || status === 'loading') return null

  if (status === 'signedOut') {
    return (
      <button
        type="button"
        onClick={() => dispatch({ type: 'openAccount', screen: 'auth' })}
        className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-line-strong bg-surface px-3.5 text-sm font-semibold hover:bg-sage-50"
      >
        <Icon name="user" size={16} />
        Sign in
      </button>
    )
  }

  return (
    <button
      type="button"
      onClick={() => dispatch({ type: 'openAccount', screen: 'history' })}
      aria-label={`Your history (${user?.email})`}
      title="Your history"
      className="inline-flex min-h-10 items-center gap-2 rounded-full border border-line-strong bg-surface pl-1 pr-3.5 text-sm font-semibold hover:bg-sage-50"
    >
      <span className="grid size-8 place-items-center rounded-full bg-sage-600 text-[13px] font-semibold uppercase text-white">
        {user?.email.charAt(0)}
      </span>
      History
    </button>
  )
}
