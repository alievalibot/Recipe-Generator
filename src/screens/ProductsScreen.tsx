import { useMemo, useState } from 'react'
import { ConflictList, IngredientEditor, parseDraft } from '../components/IngredientEditor'
import { ScreenLayout } from '../components/ScreenLayout'
import { Button } from '../components/ui'
import { allergenLabel } from '../data/allergens'
import { CUISINES } from '../data/recipes'
import { detectConflicts } from '../lib/conflicts'
import type { Preferences } from '../lib/types'
import { useStore } from '../state/store'

export function prefsSummary(p: Preferences): string {
  const diet = { all: 'All diets', vegetarian: 'Vegetarian', vegan: 'Vegan' }[p.diet]
  const cuisines = p.cuisines.includes('any')
    ? 'Any cuisine'
    : p.cuisines.map((c) => CUISINES.find((x) => x.id === c)?.label).join(', ')
  const allergens = p.allergens.length ? `No ${p.allergens.map(allergenLabel).join(', ')}` : 'No allergies'
  return [diet, cuisines, allergens].join(' · ')
}

/** Shared Generate/Regenerate handler: commits typed text, validates, then starts generation. */
export function useGenerate(draft: string, setDraft: (v: string) => void, setError: (v: string | null) => void) {
  const { state, dispatch } = useStore()
  return () => {
    const { added, errors } = parseDraft(draft, state.ingredients)
    if (added.length) dispatch({ type: 'addIngredients', items: added })
    setDraft('')
    if (state.ingredients.length + added.length === 0) {
      setError(errors[0] ?? 'Add at least one ingredient to generate recipes.')
      return
    }
    setError(null)
    dispatch({ type: 'startGeneration' })
  }
}

export function ProductsScreen() {
  const { state, dispatch } = useStore()
  const [draft, setDraft] = useState('')
  const [error, setError] = useState<string | null>(null)
  const conflicts = useMemo(() => detectConflicts(state.ingredients, state.prefs), [state.ingredients, state.prefs])
  const generate = useGenerate(draft, setDraft, setError)

  return (
    <ScreenLayout
      eyebrow="Step 2 of 2"
      title="Your products"
      onBack={() => dispatch({ type: 'go', screen: 'filters' })}
      backLabel="Back to filters"
      footer={
        <Button full icon="pot" onClick={generate}>
          Generate
        </Button>
      }
    >
      <div className="space-y-6">
        <button
          type="button"
          onClick={() => dispatch({ type: 'go', screen: 'filters' })}
          className="flex w-full items-center justify-between gap-3 rounded-xl border border-line bg-surface px-3.5 py-3 text-left"
        >
          <span className="min-w-0">
            <span className="block text-xs font-medium text-muted">Your filters</span>
            <span className="block truncate text-sm font-medium">{prefsSummary(state.prefs)}</span>
          </span>
          <span className="text-sm font-semibold text-sage-700">Edit</span>
        </button>

        <IngredientEditor draft={draft} setDraft={setDraft} conflicts={conflicts} error={error} setError={setError} />

        <ConflictList
          conflicts={conflicts}
          title={conflicts.length === 1 ? 'This ingredient conflicts with your filters' : 'These ingredients conflict with your filters'}
        />
      </div>
    </ScreenLayout>
  )
}
