import { useMemo, useState } from 'react'
import { ConflictList, IngredientEditor } from '../components/IngredientEditor'
import { AllergenInput, CuisinePicker, DietPicker } from '../components/Preferences'
import { ScreenLayout } from '../components/ScreenLayout'
import { Button, Notice } from '../components/ui'
import { detectConflicts } from '../lib/conflicts'
import { useStore } from '../state/store'
import { useGenerate } from './ProductsScreen'

export function ChangePicksScreen() {
  const { state, dispatch } = useStore()
  const [draft, setDraft] = useState('')
  const [error, setError] = useState<string | null>(null)
  const conflicts = useMemo(() => detectConflicts(state.ingredients, state.prefs), [state.ingredients, state.prefs])
  const allergenConflicts = conflicts.filter((c) => c.kind === 'allergen')
  const dietConflicts = conflicts.filter((c) => c.kind === 'diet')
  const generate = useGenerate(draft, setDraft, setError)
  const fromConflict = state.changeReason === 'conflict'
  const canGoToResults = !fromConflict && state.result?.status === 'ok'

  return (
    <ScreenLayout
      title="Change picks"
      onBack={() => dispatch({ type: 'go', screen: canGoToResults ? 'results' : 'products' })}
      backLabel={canGoToResults ? 'Back to results' : 'Back to your products'}
      footer={
        <Button full icon="refresh" onClick={generate}>
          Regenerate
        </Button>
      }
    >
      <div className="space-y-7">
        {fromConflict && allergenConflicts.length === 0 && (
          <Notice tone="info" icon="check" title="Conflicts resolved">
            <p>Your ingredients no longer conflict with your allergies. Regenerate to see recipes.</p>
          </Notice>
        )}

        {!fromConflict && <p className="text-[15px] text-ink-soft">Edit anything below and regenerate. Everything you entered is kept.</p>}

        <ConflictList
          conflicts={allergenConflicts}
          title={fromConflict ? 'We paused generation' : allergenConflicts.length === 1 ? 'Allergen conflict' : `${allergenConflicts.length} allergen conflicts`}
          intro={
            fromConflict
              ? `${allergenConflicts.length === 1 ? 'This ingredient contains' : 'These ingredients contain'} an allergen you listed. Remove ${allergenConflicts.length === 1 ? 'it' : 'them'}, or update your allergies below, then regenerate.`
              : undefined
          }
        />
        <ConflictList conflicts={dietConflicts} title="Doesn't fit your diet" />

        <IngredientEditor draft={draft} setDraft={setDraft} conflicts={conflicts} error={error} setError={setError} />

        <hr className="border-line" />

        <AllergenInput highlight={allergenConflicts.flatMap((c) => c.allergens)} />
        <DietPicker />
        <CuisinePicker />
      </div>
    </ScreenLayout>
  )
}
