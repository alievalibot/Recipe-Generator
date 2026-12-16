import { useCallback, useMemo, useState } from 'react'
import { FilterSheet } from '../components/FilterSheet'
import { AccountButton } from '../components/AccountButton'
import { Icon } from '../components/Icon'
import { RecipeCard, ingLabel, ingName } from '../components/RecipeCard'
import { ScreenLayout } from '../components/ScreenLayout'
import { Button, Notice } from '../components/ui'
import { DEFAULT_RESULT_FILTERS, useStore } from '../state/store'
import { prefsSummary } from './ProductsScreen'

export function ResultsScreen() {
  const { state, dispatch } = useStore()
  const [sheet, setSheet] = useState(false)
  const result = state.result
  const { query, filters } = state

  const activeFilters =
    (filters.sort !== 'match' ? 1 : 0) + (filters.difficulty !== 'any' ? 1 : 0) + (filters.maxTime ? 1 : 0)

  const shown = useMemo(() => {
    if (!result) return []
    const q = query.trim().toLowerCase()
    const list = result.recipes.filter(({ recipe }) => {
      if (filters.difficulty !== 'any' && recipe.difficulty !== filters.difficulty) return false
      if (filters.maxTime && recipe.prepTime + recipe.cookTime > filters.maxTime) return false
      if (!q) return true
      return (
        recipe.name.toLowerCase().includes(q) ||
        recipe.ingredients.some((ri) => ingLabel(ri).toLowerCase().includes(q) || ingName(ri).toLowerCase().includes(q))
      )
    })
    if (filters.sort === 'time') {
      list.sort((a, b) => a.recipe.prepTime + a.recipe.cookTime - (b.recipe.prepTime + b.recipe.cookTime))
    }
    return list
  }, [result, query, filters])

  const closeSheet = useCallback(() => setSheet(false), [])
  const openChange = () => dispatch({ type: 'openChange', reason: 'user' })

  if (!result) {
    // Nothing generated yet (e.g. after a reload): send the user back into the flow.
    return (
      <ScreenLayout title="Results" onBack={() => dispatch({ type: 'go', screen: 'products' })}>
        <EmptyState title="No results yet" text="Add your ingredients and generate recipes first.">
          <Button onClick={() => dispatch({ type: 'go', screen: 'products' })}>Add ingredients</Button>
        </EmptyState>
      </ScreenLayout>
    )
  }

  const total = result.recipes.length

  return (
    <ScreenLayout
      title="Results"
      onBack={() => dispatch({ type: 'go', screen: 'products' })}
      backLabel="Back to your products"
      right={<AccountButton />}
      wide
      footer={
        <Button full icon="refresh" onClick={openChange}>
          Regenerate
        </Button>
      }
    >
      <div className="space-y-4">
        <div>
          <p className="text-[15px] font-medium">
            {total === 0 ? 'No matching recipes' : `${total} ${total === 1 ? 'recipe' : 'recipes'} found`}
          </p>
          <p className="text-[13px] text-muted">{prefsSummary(result.input.preferences)}</p>
          {state.historySave === 'saved' && (
            <p className="mt-1 flex items-center gap-1 text-[13px] font-medium text-sage-700">
              <Icon name="check" size={14} strokeWidth={2.5} /> Saved to your history
            </p>
          )}
          {state.historySave === 'failed' && (
            <p className="mt-1 text-[13px] font-medium text-warn-700">Couldn't save this request to your history.</p>
          )}
        </div>

        {total > 0 && (
          <div className="sticky top-[calc(56px+env(safe-area-inset-top))] z-10 -mx-4 flex gap-2 bg-canvas px-4 py-2">
            <div className="relative flex-1">
              <Icon name="search" size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
              <input
                type="search"
                value={query}
                onChange={(e) => dispatch({ type: 'setQuery', query: e.target.value })}
                placeholder="Search recipes"
                aria-label="Search recipes or ingredients"
                className="h-12 w-full rounded-xl border border-line bg-surface pl-10 pr-3 text-base outline-none placeholder:text-muted focus:border-sage-500"
              />
            </div>
            <button
              type="button"
              onClick={() => setSheet(true)}
              className="relative inline-flex h-12 items-center gap-2 rounded-xl border border-line bg-surface px-4 text-sm font-semibold hover:bg-sage-50"
            >
              <Icon name="sliders" size={18} />
              <span>Filters</span>
              {activeFilters > 0 && (
                <span className="absolute -right-1.5 -top-1.5 grid size-5 place-items-center rounded-full bg-sage-600 text-[11px] text-white">
                  {activeFilters}
                </span>
              )}
            </button>
          </div>
        )}

        {result.ai?.status === 'unavailable' && (
          <Notice tone="info" title="AI suggestions are unavailable right now">
            <p>These results come from our recipe library. Try regenerating in a moment for AI ideas.</p>
          </Notice>
        )}
        {result.ai?.status === 'used' && result.ai.count > 0 && (
          <p className="text-[13px] text-muted">
            Includes {result.ai.count} AI-generated {result.ai.count === 1 ? 'recipe' : 'recipes'}, marked AI. They were checked against your diet and
            allergies, but have no photo and need a label check.
          </p>
        )}

        {result.ignored.length > 0 && (
          <Notice tone="warn" title="Some ingredients weren't used">
            <p>
              {result.ignored.map((c) => c.ingredient).join(', ')} {result.ignored.length > 1 ? "don't" : "doesn't"} fit your{' '}
              {result.input.preferences.diet} diet, so we left {result.ignored.length > 1 ? 'them' : 'it'} out.
            </p>
          </Notice>
        )}

        {total === 0 ? (
          <EmptyState
            title="No recipes match your picks"
            text={`None of our recipes use your ingredients within these filters${result.excludedCount ? ` (${result.excludedCount} recipes were left out by your diet, cuisine or allergies)` : ''}. Try adding ingredients or widening your filters.`}
          >
            <Button onClick={openChange}>Change ingredients or filters</Button>
          </EmptyState>
        ) : shown.length === 0 ? (
          <EmptyState title="Nothing matches your search" text="Try another word, or clear the search and filters.">
            <Button
              variant="secondary"
              onClick={() => {
                dispatch({ type: 'setQuery', query: '' })
                dispatch({ type: 'setFilters', filters: DEFAULT_RESULT_FILTERS })
              }}
            >
              Clear search and filters
            </Button>
          </EmptyState>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {shown.map((item) => (
              <li key={item.recipe.id} className="flex">
                <RecipeCard item={item} onOpen={() => dispatch({ type: 'openRecipe', id: item.recipe.id })} />
              </li>
            ))}
          </ul>
        )}

        {total > 0 && (
          <p className="pt-2 text-center text-xs text-muted">
            Allergen filtering is a guide, not a guarantee of food safety. Always check product labels.
          </p>
        )}
      </div>

      {sheet && (
        <FilterSheet
          value={filters}
          onClose={closeSheet}
          onApply={(f) => {
            dispatch({ type: 'setFilters', filters: f })
            setSheet(false)
          }}
        />
      )}
    </ScreenLayout>
  )
}

export function EmptyState({ title, text, children }: { title: string; text: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-line-strong bg-surface px-6 py-10 text-center">
      <span className="grid size-12 place-items-center rounded-full bg-sage-50 text-sage-600">
        <Icon name="pot" size={24} />
      </span>
      <p className="mt-4 text-base font-semibold">{title}</p>
      <p className="mt-1 max-w-sm text-sm text-muted">{text}</p>
      {children && <div className="mt-5">{children}</div>}
    </div>
  )
}
