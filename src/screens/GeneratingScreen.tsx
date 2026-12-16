import { useEffect, useRef, useState } from 'react'
import { Icon } from '../components/Icon'
import { ScreenLayout } from '../components/ScreenLayout'
import { Button, Notice, cx } from '../components/ui'
import { RECIPES } from '../data/recipes'
import { detectConflicts } from '../lib/conflicts'
import { getEngine } from '../lib/engine'
import { saveHistory } from '../lib/account'
import { useAuth } from '../state/auth'
import type { GenerationResult } from '../lib/types'
import { useStore } from '../state/store'

const STEPS = ['Analyzing your ingredients', 'Checking dietary preferences', 'Checking allergens', 'Finding matching recipes']
const ALLERGEN_STEP = 2
const STEP_MS = 700

type StepState = 'pending' | 'active' | 'done' | 'flagged'

export function GeneratingScreen() {
  const { state, dispatch } = useStore()
  const auth = useAuth()
  const [step, setStep] = useState(0)
  const [flagged, setFlagged] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  // One request per attempt, even when React (StrictMode) runs the effect twice.
  const request = useRef<{ attempt: number; promise: Promise<GenerationResult> } | null>(null)
  const engine = getEngine()

  useEffect(() => {
    let cancelled = false
    const timers: number[] = []
    const wait = (ms: number) => new Promise<void>((r) => timers.push(window.setTimeout(r, ms)))

    async function run() {
      setStep(0)
      setFlagged(false)
      setError(null)
      try {
        if (request.current?.attempt !== attempt) {
          request.current = { attempt, promise: engine.generate({ ingredients: state.ingredients, preferences: state.prefs }) }
        }
        const resultPromise = request.current.promise
        // The allergen check is local and instant, so the steps can animate while the engine works.
        const conflict = detectConflicts(state.ingredients, state.prefs).some((c) => c.kind === 'allergen')
        const last = conflict ? ALLERGEN_STEP : STEPS.length - 1
        for (let s = 0; s <= last; s++) {
          if (cancelled) return
          setStep(s)
          // The last step stays active until the engine (possibly the AI) has answered.
          await (s === last && !conflict ? Promise.all([resultPromise, wait(STEP_MS)]) : wait(STEP_MS))
        }
        const result = await resultPromise
        if (cancelled) return
        if (result.status === 'conflict') {
          setFlagged(true)
          await wait(1100)
        } else {
          setStep(STEPS.length)
          await wait(300)
        }
        if (cancelled) return
        dispatch({ type: 'generationDone', result })
        // Signed-in users get every completed request saved to their history.
        if (result.status === 'ok' && auth.status === 'signedIn') {
          dispatch({ type: 'historySave', status: 'saving' })
          saveHistory(result).then(
            () => dispatch({ type: 'historySave', status: 'saved' }),
            () => dispatch({ type: 'historySave', status: 'failed' }),
          )
        }
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Unknown error')
      }
    }
    run()
    return () => {
      cancelled = true
      timers.forEach(clearTimeout)
    }
    // Run once per attempt with the inputs captured at start.
  }, [attempt]) // eslint-disable-line react-hooks/exhaustive-deps

  const stateOf = (i: number): StepState => {
    if (flagged && i === ALLERGEN_STEP) return 'flagged'
    if (i < step) return 'done'
    if (i === step) return 'active'
    return 'pending'
  }

  if (error) {
    return (
      <ScreenLayout title="Generating" onBack={() => dispatch({ type: 'go', screen: 'products' })} backLabel="Back to your products">
        <div className="space-y-4 pt-6">
          <Notice tone="danger" title="We couldn't generate recipes">
            <p>Something went wrong while matching your ingredients. Your ingredients and filters are saved.</p>
          </Notice>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button icon="refresh" onClick={() => setAttempt((a) => a + 1)}>
              Try again
            </Button>
            <Button variant="secondary" onClick={() => dispatch({ type: 'go', screen: 'products' })}>
              Edit ingredients
            </Button>
          </div>
        </div>
      </ScreenLayout>
    )
  }

  return (
    <ScreenLayout title="Generating" wide>
      <div className="mx-auto max-w-xl" aria-live="polite">
        <div className="flex items-center gap-4 rounded-2xl border border-line bg-surface p-4">
          <div className="relative grid size-12 shrink-0 place-items-center">
            {flagged ? (
              <span className="grid size-12 place-items-center rounded-full bg-danger-50 text-danger-600">
                <Icon name="alert" size={22} />
              </span>
            ) : (
              <span className="size-10 animate-spin rounded-full border-[3px] border-sage-100 border-t-sage-600" role="status" aria-label="Loading" />
            )}
          </div>
          <div className="min-w-0">
            <p className="font-semibold">{flagged ? 'Allergen conflict found' : 'Finding recipes for you'}</p>
            <p className="text-[13px] text-muted">
              {flagged ? 'Taking you to Change picks to review it.' : `${state.ingredients.length} ingredients · checking against ${RECIPES.length} recipes`}
            </p>
          </div>
        </div>

        <ol className="mt-4 space-y-1">
          {STEPS.map((label, i) => {
            const s = stateOf(i)
            return (
              <li key={label} className={cx('flex min-h-11 items-center gap-3 py-1 rounded-lg px-2 text-[15px]', s === 'pending' && 'text-muted')}>
                <span
                  className={cx(
                    'grid size-6 shrink-0 place-items-center rounded-full border',
                    s === 'done' && 'border-sage-600 bg-sage-600 text-white',
                    s === 'active' && 'border-sage-600 text-sage-600',
                    s === 'pending' && 'border-line-strong',
                    s === 'flagged' && 'border-danger-600 bg-danger-600 text-white',
                  )}
                >
                  {s === 'done' && <Icon name="check" size={14} strokeWidth={3} />}
                  {s === 'active' && <span className="size-2 animate-pulse rounded-full bg-sage-600" />}
                  {s === 'flagged' && <Icon name="close" size={14} strokeWidth={3} />}
                </span>
                <span className={cx(s === 'active' && 'font-medium', s === 'flagged' && 'font-medium text-danger-700')}>
                  {label}
                  {s === 'active' && i === STEPS.length - 1 && engine.name === 'openai' && (
                    <span className="block text-[13px] font-normal text-muted">Creating new ideas with AI. This can take a few seconds.</span>
                  )}
                </span>
              </li>
            )
          })}
        </ol>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <div key={i} className={cx('overflow-hidden rounded-2xl border border-line bg-surface', i === 2 && 'hidden lg:block')}>
            <div className="skeleton aspect-[16/10]" />
            <div className="space-y-2.5 p-4">
              <div className="skeleton h-4 w-3/4 rounded" />
              <div className="skeleton h-3 w-1/2 rounded" />
              <div className="skeleton h-2 w-full rounded-full" />
              <div className="flex gap-2">
                <div className="skeleton h-5 w-16 rounded" />
                <div className="skeleton h-5 w-14 rounded" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </ScreenLayout>
  )
}
