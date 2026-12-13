import { RECIPES } from '../../data/recipes'
import { INGREDIENT_BY_ID } from '../../data/ingredients'
import { isKnownAllergen } from '../../data/allergens'
import { detectConflicts } from '../conflicts'
import { normalize, resolveIngredient } from '../ingredients'
import type { AllergenId, Diet, GenerationResult, Preferences, RankedRecipe, Recipe, RecipeIngredient, ResolvedIngredient } from '../types'
import type { GenerationRequest, RecipeEngine } from './index'

/** Is this recipe ingredient counted for matching? Pantry staples and optional extras are not. */
export const isRequired = (ri: RecipeIngredient) => !ri.optional && !ri.pantry && !INGREDIENT_BY_ID.get(ri.id)?.pantry

export function recipeAllergens(recipe: Recipe): { contains: AllergenId[]; mayContain: AllergenId[] } {
  const contains = new Set<AllergenId>(recipe.allergens)
  const may = new Set<AllergenId>(recipe.mayContain)
  for (const ri of recipe.ingredients) {
    const info = INGREDIENT_BY_ID.get(ri.id)
    info?.allergens.forEach((a) => contains.add(a))
    info?.mayContain.forEach((a) => may.add(a))
  }
  contains.forEach((a) => may.delete(a))
  return { contains: [...contains], mayContain: [...may] }
}

export function fitsDiet(recipe: Recipe, diet: Diet): boolean {
  if (diet === 'all') return true
  const ok = diet === 'vegan' ? recipe.diet === 'vegan' : recipe.diet === 'vegan' || recipe.diet === 'vegetarian'
  if (!ok) return false
  // Defensive: verify ingredients too, in case recipe metadata is wrong.
  return recipe.ingredients.every((ri) => {
    const animal = INGREDIENT_BY_ID.get(ri.id)?.animal
    if (!animal) return true
    return diet === 'vegetarian' ? !['meat', 'fish', 'shellfish'].includes(animal) : false
  })
}

export function fitsCuisine(recipe: Recipe, prefs: Preferences): boolean {
  const picks = prefs.cuisines.filter((c) => c !== 'any')
  return picks.length === 0 || picks.includes(recipe.cuisine as never)
}

/** Exclude when the recipe contains (or may contain) any declared allergen. */
export function conflictsWithAllergens(recipe: Recipe, allergens: string[]): boolean {
  if (!allergens.length) return false
  const { contains, mayContain } = recipeAllergens(recipe)
  const all = new Set<string>([...contains, ...mayContain])
  const names = recipe.ingredients.flatMap((ri) => {
    const info = INGREDIENT_BY_ID.get(ri.id)
    return [ri.label?.toLowerCase() ?? '', info?.name.toLowerCase() ?? '', ...(info?.aliases ?? [])]
  })
  return allergens.some((a) => (isKnownAllergen(a) ? all.has(a) : names.some((n) => n.includes(a.toLowerCase()))))
}

function hasIngredient(ri: RecipeIngredient, pantry: ResolvedIngredient[]): boolean {
  return pantry.some((p) => {
    if (p.info) return p.info.id === ri.id
    // Unknown user ingredient: match by name against the recipe line.
    const label = (ri.label ?? INGREDIENT_BY_ID.get(ri.id)?.name ?? ri.id).toLowerCase()
    return p.key.length >= 3 && label.includes(p.key)
  })
}

export function sortRanked(list: RankedRecipe[]): RankedRecipe[] {
  return list.sort(
    (a, b) =>
      b.matchPct - a.matchPct ||
      b.have.length - a.have.length ||
      a.recipe.prepTime + a.recipe.cookTime - (b.recipe.prepTime + b.recipe.cookTime),
  )
}

export function rankRecipe(recipe: Recipe, pantry: ResolvedIngredient[]): RankedRecipe {
  const required = recipe.ingredients.filter(isRequired)
  const have = required.filter((ri) => hasIngredient(ri, pantry))
  const missing = required.filter((ri) => !hasIngredient(ri, pantry))
  const { contains, mayContain } = recipeAllergens(recipe)
  return {
    recipe,
    matchPct: required.length ? Math.round((have.length / required.length) * 100) : 0,
    have,
    missing,
    requiredCount: required.length,
    allergens: contains,
    mayContain,
  }
}

/**
 * Pure, synchronous generation pipeline. Stages follow the product spec:
 * 1 read ingredients → 2 diet → 3 cuisine → 4 allergen conflicts → 5 find → 6 rank.
 */
export function generateRecipes({ ingredients, preferences }: GenerationRequest): GenerationResult {
  const base = { input: { ingredients, preferences }, generatedAt: Date.now() }

  // 1. Read the selected ingredients.
  const resolved = ingredients.map((raw) => resolveIngredient(raw))
  const conflicts = detectConflicts(ingredients, preferences)

  // 2. Apply dietary restrictions: diet-conflicting ingredients are left out of matching.
  const ignored = conflicts.filter((c) => c.kind === 'diet')
  const ignoredKeys = new Set(ignored.map((c) => normalize(c.ingredient)))
  const usable = resolved.filter((r) => !ignoredKeys.has(normalize(r.raw)))
  let candidates = RECIPES.filter((r) => fitsDiet(r, preferences.diet))

  // 3. Apply cuisine preferences.
  candidates = candidates.filter((r) => fitsCuisine(r, preferences))

  // 4. Identify conflicts with declared allergens.
  const allergenConflicts = conflicts.filter((c) => c.kind === 'allergen')
  if (allergenConflicts.length) {
    return { ...base, status: 'conflict', recipes: [], conflicts: allergenConflicts, ignored, excludedCount: 0 }
  }
  candidates = candidates.filter((r) => !conflictsWithAllergens(r, preferences.allergens))
  const excludedCount = RECIPES.length - candidates.length

  // 5. Find suitable recipes: use at least two of the user's ingredients (one if they only
  //    entered one). If nothing qualifies, fall back to any recipe that uses one of them.
  const scored = candidates.map((r) => rankRecipe(r, usable))
  const minHave = Math.min(2, usable.length)
  let ranked = scored.filter((r) => r.have.length >= Math.max(minHave, 1))
  if (!ranked.length) ranked = scored.filter((r) => r.have.length > 0)

  // 6. Rank by ingredient match, then by number of matches, then by total time.
  sortRanked(ranked)

  return { ...base, status: 'ok', recipes: ranked, conflicts: [], ignored, excludedCount }
}

export const localEngine: RecipeEngine = {
  name: 'local',
  async generate(req) {
    return generateRecipes(req)
  },
}
