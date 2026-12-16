import { useCallback, useEffect, useState } from 'react'
import { Icon } from '../components/Icon'
import { ScreenLayout } from '../components/ScreenLayout'
import { TwoFactorCard } from '../components/TwoFactor'
import { Button, MiniChip, Notice } from '../components/ui'
import { ApiError, deleteHistory, errorMessage, getHistoryResult, listHistory, type HistoryItem } from '../lib/account'
import { useAuth } from '../state/auth'
import { useStore } from '../state/store'
import { prefsSummary } from './ProductsScreen'
import { EmptyState } from './ResultsScreen'

const dateFormat = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })

export function HistoryScreen() {
  const { state, dispatch } = useStore()
  const auth = useAuth()
  const [items, setItems] = useState<HistoryItem[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [opening, setOpening] = useState<number | null>(null)
  const [confirming, setConfirming] = useState<number | null>(null)

  const back = () => dispatch({ type: 'go', screen: state.returnTo === 'auth' ? 'filters' : state.returnTo })

  const handle = useCallback(
    (e: unknown) => {
      if (e instanceof ApiError && e.status === 401) auth.expire()
      else setError(errorMessage(e))
    },
    [auth],
  )

  const load = useCallback(() => {
    setError(null)
    setItems(null)
    listHistory().then(setItems, handle)
  }, [handle])

  useEffect(() => {
    if (auth.status === 'signedIn') load()
  }, [auth.status, load])

  async function open(item: HistoryItem) {
    setOpening(item.id)
    try {
      dispatch({ type: 'restoreFromHistory', result: await getHistoryResult(item.id) })
    } catch (e) {
      handle(e)
      setOpening(null)
    }
  }

  async function remove(id: number) {
    setConfirming(null)
    try {
      await deleteHistory(id)
      setItems((list) => list?.filter((i) => i.id !== id) ?? null)
    } catch (e) {
      handle(e)
    }
  }

  if (auth.status !== 'signedIn') {
    return (
      <ScreenLayout title="Your history" onBack={back}>
        <EmptyState title="Sign in to see your history" text="Your requests are saved to your account, so you can open them again on any device.">
          <Button onClick={() => dispatch({ type: 'openAccount', screen: 'auth' })}>Sign in</Button>
        </EmptyState>
      </ScreenLayout>
    )
  }

  return (
    <ScreenLayout title="Your account" onBack={back}>
      <div className="space-y-5">
        <div className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-sage-600 font-semibold uppercase text-white">
            {auth.user?.email.charAt(0)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-muted">Signed in as</p>
            <p className="truncate text-sm font-semibold">{auth.user?.email}</p>
          </div>
          <Button variant="ghost" icon="logout" onClick={() => auth.signOut().then(() => dispatch({ type: 'go', screen: 'filters' }))}>
            Sign out
          </Button>
        </div>

        <TwoFactorCard />

        <h2 className="pt-1 text-[15px] font-semibold">Your requests</h2>

        {error && (
          <Notice tone="danger" title="Couldn't load your history">
            <p>{error}</p>
            <button type="button" onClick={load} className="font-semibold underline underline-offset-2">
              Try again
            </button>
          </Notice>
        )}

        {!items && !error && (
          <ul className="space-y-3" aria-label="Loading history">
            {[0, 1, 2].map((i) => (
              <li key={i} className="space-y-2.5 rounded-2xl border border-line bg-surface p-4">
                <div className="skeleton h-3 w-24 rounded" />
                <div className="skeleton h-4 w-3/4 rounded" />
                <div className="skeleton h-3 w-1/2 rounded" />
              </li>
            ))}
          </ul>
        )}

        {items && items.length === 0 && (
          <EmptyState title="No requests yet" text="Every time you generate recipes, the request and its results are saved here.">
            <Button onClick={() => dispatch({ type: 'go', screen: 'products' })}>Generate recipes</Button>
          </EmptyState>
        )}

        {items && items.length > 0 && (
          <>
            <p className="text-[13px] text-muted">
              {items.length} saved {items.length === 1 ? 'request' : 'requests'}. Tap one to open its results.
            </p>
            <ul className="space-y-3">
              {items.map((item) => (
                <li key={item.id} className="rounded-2xl border border-line bg-surface">
                  <button
                    type="button"
                    onClick={() => open(item)}
                    disabled={opening !== null}
                    className="block w-full rounded-t-2xl p-4 pb-3 text-left hover:bg-sage-50/60 disabled:cursor-wait"
                  >
                    <span className="flex items-center gap-1.5 text-xs font-medium text-muted">
                      <Icon name="clock" size={14} />
                      {dateFormat.format(item.createdAt)}
                      {opening === item.id && <span className="ml-auto text-sage-700">Opening…</span>}
                    </span>
                    <span className="mt-1.5 block font-semibold leading-snug">{item.input.ingredients.join(', ')}</span>
                    <span className="mt-0.5 block text-[13px] text-muted">{prefsSummary(item.input.preferences)}</span>
                    {item.topRecipes.length > 0 && (
                      <span className="mt-2 block truncate text-[13px] text-ink-soft">
                        {item.topRecipes.join(' · ')}
                        {item.recipeCount > item.topRecipes.length && ` +${item.recipeCount - item.topRecipes.length} more`}
                      </span>
                    )}
                  </button>
                  <div className="flex min-h-12 items-center gap-2 border-t border-line px-4 py-1.5">
                    {confirming === item.id ? (
                      <>
                        <span className="flex-1 text-[13px] font-medium">Delete this request?</span>
                        <Button variant="ghost" onClick={() => setConfirming(null)}>
                          Cancel
                        </Button>
                        <Button variant="danger" onClick={() => remove(item.id)}>
                          Delete
                        </Button>
                      </>
                    ) : (
                      <>
                        <span className="flex flex-1 flex-wrap gap-1.5">
                          <MiniChip tone="sage">
                            {item.recipeCount} {item.recipeCount === 1 ? 'recipe' : 'recipes'}
                          </MiniChip>
                          {item.aiCount > 0 && <MiniChip>{item.aiCount} AI</MiniChip>}
                        </span>
                        <button
                          type="button"
                          onClick={() => setConfirming(item.id)}
                          aria-label="Delete this request"
                          className="grid size-10 place-items-center rounded-full text-muted hover:bg-danger-50 hover:text-danger-600"
                        >
                          <Icon name="trash" size={18} />
                        </button>
                      </>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </ScreenLayout>
  )
}
