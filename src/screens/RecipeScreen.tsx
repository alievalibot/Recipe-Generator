import { useMemo } from 'react'
import { Icon, type IconName } from '../components/Icon'
import { MatchBar, formatMinutes, ingLabel } from '../components/RecipeCard'
import { RecipeImage } from '../components/RecipeImage'
import { ScreenLayout } from '../components/ScreenLayout'
import { Button, MiniChip, Notice, cx } from '../components/ui'
import { allergenLabel } from '../data/allergens'
import { INGREDIENT_BY_ID } from '../data/ingredients'
import { RECIPE_BY_ID } from '../data/recipes'
import { isRequired, rankRecipe } from '../lib/engine/local'
import { resolveIngredient } from '../lib/ingredients'
import { useStore } from '../state/store'
import { EmptyState } from './ResultsScreen'

const DIET_LABEL = { vegan: 'Vegan', vegetarian: 'Vegetarian', pescatarian: 'Pescatarian', meat: 'Contains meat' }

export function RecipeScreen() {
  const { state, dispatch } = useStore()
  const back = () => dispatch({ type: 'go', screen: 'results' })

  const ranked = useMemo(() => {
    const id = state.selectedRecipeId
    if (!id) return null
    const fromResult = state.result?.recipes.find((r) => r.recipe.id === id)
    if (fromResult) return fromResult
    const recipe = RECIPE_BY_ID.get(id)
    return recipe ? rankRecipe(recipe, state.ingredients.map(resolveIngredient)) : null
  }, [state.selectedRecipeId, state.result, state.ingredients])

  if (!ranked) {
    return (
      <ScreenLayout title="Recipe" onBack={back} backLabel="Back to results">
        <EmptyState title="Recipe not found" text="This recipe is no longer available.">
          <Button onClick={back}>Back to results</Button>
        </EmptyState>
      </ScreenLayout>
    )
  }

  const { recipe, have, matchPct, requiredCount, allergens, mayContain } = ranked
  const haveIds = new Set(have.map((h) => h.id))

  const meta: { icon: IconName; label: string; value: string }[] = [
    { icon: 'clock', label: 'Prep', value: formatMinutes(recipe.prepTime) },
    { icon: 'flame', label: 'Cook', value: recipe.cookTime ? formatMinutes(recipe.cookTime) : 'No cooking' },
    { icon: 'gauge', label: 'Difficulty', value: recipe.difficulty },
    { icon: 'users', label: 'Servings', value: String(recipe.servings) },
  ]

  return (
    <ScreenLayout
      title={recipe.name}
      eyebrow="Recipe"
      onBack={back}
      backLabel="Back to results"
      wide
      footer={
        <Button full icon="check" onClick={() => dispatch({ type: 'complete' })}>
          Done
        </Button>
      }
    >
      <article className="space-y-6">
        <div className="-mx-4 overflow-hidden bg-sage-50 sm:mx-0 sm:rounded-2xl">
          <RecipeImage
            src={recipe.image}
            alt={recipe.name}
            fallbackLabel={recipe.source === 'ai' ? 'AI-generated recipe · no photo' : undefined}
            className="aspect-[4/3] w-full object-cover sm:aspect-[21/9]"
          />
        </div>

        <div className="space-y-2">
          <div className="flex flex-wrap gap-1.5">
            {recipe.source === 'ai' && <MiniChip tone="warn">AI-generated</MiniChip>}
            <MiniChip tone="sage">{DIET_LABEL[recipe.diet]}</MiniChip>
            <MiniChip>
              <span className="capitalize">{recipe.cuisine}</span>
            </MiniChip>
          </div>
          <h2 className="text-[28px] font-semibold leading-tight tracking-tight">{recipe.name}</h2>
          <p className="text-[15px] text-ink-soft">{recipe.description}</p>
        </div>

        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {meta.map((m) => (
            <div key={m.label} className="flex items-center gap-3 rounded-xl border border-line bg-surface p-3">
              <Icon name={m.icon} size={18} className="shrink-0 text-sage-600" />
              <div className="min-w-0">
                <dt className="text-xs text-muted">{m.label}</dt>
                <dd className="text-sm font-semibold">{m.value}</dd>
              </div>
            </div>
          ))}
        </dl>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] lg:items-start">
          <section aria-labelledby="ing-title" className="space-y-3 rounded-2xl border border-line bg-surface p-4">
            <div className="flex items-baseline justify-between gap-3">
              <h3 id="ing-title" className="text-lg font-semibold">
                Ingredients
              </h3>
              <span className="text-[13px] font-medium text-muted">
                {have.length} of {requiredCount} · {matchPct}%
              </span>
            </div>
            <MatchBar pct={matchPct} />
            <ul className="divide-y divide-line">
              {recipe.ingredients.map((ri, idx) => {
                const pantry = ri.pantry || INGREDIENT_BY_ID.get(ri.id)?.pantry
                const counted = isRequired(ri)
                const owned = haveIds.has(ri.id)
                return (
                  <li key={`${ri.id}-${idx}`} className="flex items-center gap-3 py-2.5">
                    <span
                      className={cx(
                        'grid size-6 shrink-0 place-items-center rounded-full',
                        owned && 'bg-sage-600 text-white',
                        counted && !owned && 'border-2 border-dashed border-line-strong',
                        !counted && 'bg-line/60 text-muted',
                      )}
                      aria-hidden="true"
                    >
                      {owned && <Icon name="check" size={13} strokeWidth={3} />}
                      {!counted && <span className="block h-0.5 w-2 rounded bg-current" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className={cx('text-[15px]', counted && !owned && 'text-ink')}>{ingLabel(ri)}</p>
                      <p className="text-xs text-muted">{ri.qty}</p>
                    </div>
                    {owned && <MiniChip tone="sage">You have it</MiniChip>}
                    {counted && !owned && <MiniChip tone="warn">Missing</MiniChip>}
                    {!counted && <span className="text-xs text-muted">{pantry ? 'Pantry' : 'Optional'}</span>}
                  </li>
                )
              })}
            </ul>
            <p className="text-xs text-muted">Pantry staples and optional extras don't count toward the match.</p>
          </section>

          <div className="space-y-6">
            <section aria-labelledby="steps-title" className="space-y-3">
              <h3 id="steps-title" className="text-lg font-semibold">
                Instructions
              </h3>
              <ol className="space-y-3">
                {recipe.steps.map((s, idx) => (
                  <li key={idx} className="flex gap-3 rounded-xl border border-line bg-surface p-3.5">
                    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-sage-50 text-sm font-semibold text-sage-700">
                      {idx + 1}
                    </span>
                    <p className="pt-0.5 text-[15px] leading-relaxed">{s}</p>
                  </li>
                ))}
              </ol>
            </section>

            <section aria-labelledby="allergen-title" className="space-y-3">
              <h3 id="allergen-title" className="text-lg font-semibold">
                Allergen information
              </h3>
              <div className="space-y-2 rounded-xl border border-line bg-surface p-3.5 text-sm">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 font-medium">Contains:</span>
                  {allergens.length ? allergens.map((a) => <MiniChip key={a} tone="danger">{allergenLabel(a)}</MiniChip>) : <span className="text-muted">None of the major allergens</span>}
                </div>
                {mayContain.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="mr-1 font-medium">May contain:</span>
                    {mayContain.map((a) => (
                      <MiniChip key={a} tone="warn">
                        {allergenLabel(a)}
                      </MiniChip>
                    ))}
                  </div>
                )}
              </div>
              {!recipe.allergenInfoComplete && (
                <Notice tone="warn" title="Allergen information is incomplete">
                  <p>{recipe.allergenNote}</p>
                </Notice>
              )}
              <Notice tone="info">
                <p>Allergen details are a guide, not a guarantee of food safety. Ingredients vary by brand, so always check product labels.</p>
              </Notice>
            </section>
          </div>
        </div>
      </article>
    </ScreenLayout>
  )
}
