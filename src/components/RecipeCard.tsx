import { INGREDIENT_BY_ID } from '../data/ingredients'
import type { RankedRecipe, RecipeIngredient } from '../lib/types'
import { Icon } from './Icon'
import { RecipeImage } from './RecipeImage'
import { MiniChip, cx } from './ui'

export const ingName = (ri: RecipeIngredient) => INGREDIENT_BY_ID.get(ri.id)?.name ?? ri.label ?? ri.id
export const ingLabel = (ri: RecipeIngredient) => ri.label ?? ingName(ri)

export function formatMinutes(min: number): string {
  if (min < 60) return `${min} min`
  const h = Math.floor(min / 60)
  const m = min % 60
  return m ? `${h} h ${m} min` : `${h} h`
}

export function MatchBar({ pct }: { pct: number }) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-line" role="presentation">
      <div className="h-full rounded-full bg-sage-600" style={{ width: `${Math.max(pct, 3)}%` }} />
    </div>
  )
}

function ChipList({ items, tone, max = 4 }: { items: RecipeIngredient[]; tone: 'sage' | 'neutral'; max?: number }) {
  const shown = items.slice(0, max)
  const rest = items.length - shown.length
  return (
    <div className="flex flex-wrap gap-1.5">
      {shown.map((ri, idx) => (
        <MiniChip key={`${ri.id}-${idx}`} tone={tone}>
          {ingName(ri)}
        </MiniChip>
      ))}
      {rest > 0 && <MiniChip tone={tone}>+{rest} more</MiniChip>}
    </div>
  )
}

export function RecipeCard({ item, onOpen }: { item: RankedRecipe; onOpen: () => void }) {
  const { recipe, matchPct, have, missing, requiredCount } = item
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group flex w-full flex-col overflow-hidden rounded-2xl border border-line bg-surface text-left transition-colors hover:border-line-strong"
    >
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-sage-50">
        <RecipeImage src={recipe.image} alt={recipe.name} className="size-full object-cover" fallbackLabel={recipe.source === 'ai' ? 'AI recipe · no photo' : undefined} />
        {recipe.source === 'ai' && (
          <span className="absolute right-3 top-3 rounded-full bg-ink/85 px-2.5 py-1 text-xs font-semibold text-white">AI</span>
        )}
        <span
          className={cx(
            'absolute left-3 top-3 rounded-full px-2.5 py-1 text-xs font-semibold',
            matchPct === 100 ? 'bg-sage-600 text-white' : 'bg-white/95 text-ink',
          )}
        >
          {matchPct}% match
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div>
          <h3 className="text-[17px] font-semibold leading-snug">{recipe.name}</h3>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-muted">
            <span className="inline-flex items-center gap-1.5">
              <Icon name="clock" size={15} />
              {formatMinutes(recipe.prepTime + recipe.cookTime)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Icon name="gauge" size={15} />
              {recipe.difficulty}
            </span>
            <span className="capitalize">{recipe.cuisine}</span>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex justify-between text-[13px]">
            <span className="font-medium">
              You have {have.length} of {requiredCount}
            </span>
          </div>
          <MatchBar pct={matchPct} />
        </div>

        <div className="space-y-2">
          <div className="space-y-1">
            <p className="text-xs font-medium text-muted">Available</p>
            <ChipList items={have} tone="sage" />
          </div>
          {missing.length > 0 ? (
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted">Missing</p>
              <ChipList items={missing} tone="neutral" />
            </div>
          ) : (
            <p className="text-xs font-medium text-sage-700">You have everything you need.</p>
          )}
        </div>

        {!recipe.allergenInfoComplete && (
          <p className="mt-auto inline-flex items-center gap-1.5 text-xs font-medium text-warn-700">
            <Icon name="alert" size={14} />
            Allergen info incomplete — check labels
          </p>
        )}
      </div>
    </button>
  )
}
