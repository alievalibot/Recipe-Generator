import { isKnownAllergen } from '../../data/allergens'
import { RECIPES } from '../../data/recipes'
import { ingredientAllergens, nameViolatesDiet } from '../conflicts'
import { findIngredientLoose, normalize, resolveIngredient } from '../ingredients'
import type { AllergenId, Cuisine, Difficulty, GenerationResult, Recipe, RecipeDiet, RecipeIngredient } from '../types'
import type { GenerationRequest, RecipeEngine } from './index'
import { conflictsWithAllergens, fitsCuisine, fitsDiet, generateRecipes, rankRecipe, sortRanked } from './local'

const ENDPOINT = `${import.meta.env.BASE_URL}api/recipes`
const TIMEOUT_MS = 50_000

const CUISINES: Cuisine[] = ['italian', 'asian', 'mediterranean', 'mexican']
const DIETS: RecipeDiet[] = ['vegan', 'vegetarian', 'pescatarian', 'meat']
const DIFFICULTIES: Difficulty[] = ['Easy', 'Medium', 'Hard']

const isStr = (v: unknown, max = 500): v is string => typeof v === 'string' && v.trim().length > 0 && v.length <= max
const int = (v: unknown, min: number, max: number, fallback: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : fallback

/** Turn one untrusted AI recipe into a Recipe, or null if it is malformed. */
export function toRecipe(raw: unknown, index: number, batch: number): Recipe | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (!isStr(r.name, 80) || !Array.isArray(r.ingredients) || !Array.isArray(r.steps)) return null
  if (!CUISINES.includes(r.cuisine as Cuisine) || !DIETS.includes(r.diet as RecipeDiet)) return null

  const ingredients: RecipeIngredient[] = []
  const unverified: string[] = []
  for (const item of r.ingredients.slice(0, 25)) {
    if (!item || typeof item !== 'object') continue
    const it = item as Record<string, unknown>
    if (!isStr(it.name, 60)) continue
    const trimmed = it.name.trim()
    const name = trimmed.charAt(0).toUpperCase() + trimmed.slice(1)
    const info = findIngredientLoose(name)
    if (!info) unverified.push(name)
    ingredients.push({
      id: info ? info.id : `ai:${normalize(name)}`,
      qty: isStr(it.quantity, 40) ? it.quantity.trim() : 'to taste',
      label: info && info.name.toLowerCase() === name.toLowerCase() ? undefined : name,
      optional: it.optional === true || undefined,
      pantry: (!info && it.pantry === true) || undefined,
    })
  }
  const steps = r.steps.filter((s): s is string => isStr(s, 600)).slice(0, 10)
  if (ingredients.length < 3 || steps.length < 2) return null

  const declared = Array.isArray(r.allergens) ? r.allergens.filter((a): a is AllergenId => typeof a === 'string' && isKnownAllergen(a)) : []

  return {
    id: `ai-${batch}-${index}`,
    source: 'ai',
    name: r.name.trim(),
    image: '',
    cuisine: r.cuisine as Cuisine,
    diet: r.diet as RecipeDiet,
    description: isStr(r.description, 200) ? r.description.trim() : '',
    ingredients,
    allergens: [...new Set(declared)],
    mayContain: [],
    allergenInfoComplete: false,
    allergenNote: unverified.length
      ? `AI-generated recipe. We couldn't verify ${unverified.join(', ')} against our allergen list. Check every label before cooking.`
      : 'AI-generated recipe. Allergens were checked against our ingredient list, but always check product labels.',
    prepTime: int(r.prepTime, 0, 600, 15),
    cookTime: int(r.cookTime, 0, 600, 20),
    difficulty: DIFFICULTIES.includes(r.difficulty as Difficulty) ? (r.difficulty as Difficulty) : 'Medium',
    servings: int(r.servings, 1, 12, 4),
    steps,
  }
}

/**
 * The model is told the rules, but its output is never trusted: every AI recipe is
 * re-checked here against the same diet, cuisine and allergen rules as library recipes.
 */
export function isSafeForUser(recipe: Recipe, req: GenerationRequest): boolean {
  const { diet, allergens } = req.preferences
  if (!fitsDiet(recipe, diet) || !fitsCuisine(recipe, req.preferences)) return false
  if (conflictsWithAllergens(recipe, allergens)) return false
  return recipe.ingredients.every((ri) => {
    const name = ri.label ?? ri.id
    if (nameViolatesDiet(name, diet)) return false
    // Check the full written name by keyword too, so "peanut butter" can't pass as "butter".
    return ingredientAllergens({ raw: name, key: normalize(name) }, allergens).length === 0
  })
}

async function fetchAiRecipes(req: GenerationRequest, avoid: string[]): Promise<{ status: 'ok'; recipes: unknown[] } | { status: 'off' | 'unavailable' }> {
  let res: Response
  try {
    res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ingredients: req.ingredients, preferences: req.preferences, avoid }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
  } catch {
    return { status: 'unavailable' }
  }
  // No API server (static hosting) or no key configured: quietly use the library only.
  if (res.status === 404 || res.status === 405 || res.status === 503) return { status: 'off' }
  if (!res.ok || !res.headers.get('content-type')?.includes('application/json')) {
    return { status: res.ok ? 'off' : 'unavailable' }
  }
  try {
    const data = (await res.json()) as { recipes?: unknown }
    return Array.isArray(data.recipes) ? { status: 'ok', recipes: data.recipes } : { status: 'unavailable' }
  } catch {
    return { status: 'unavailable' }
  }
}

let batch = 0

/** Library matches plus AI-generated recipes, ranked together. Falls back to the library on any AI failure. */
export const openaiEngine: RecipeEngine = {
  name: 'openai',
  async generate(req): Promise<GenerationResult> {
    const local = generateRecipes(req)
    // Allergen conflicts stop generation before any AI call.
    if (local.status === 'conflict') return local

    const ignored = new Set(local.ignored.map((c) => c.ingredient))
    const usable = req.ingredients.filter((i) => !ignored.has(i))
    const ai = await fetchAiRecipes({ ...req, ingredients: usable }, local.recipes.slice(0, 10).map((r) => r.recipe.name))
    if (ai.status !== 'ok') return { ...local, ai: { status: ai.status, count: 0, rejected: 0 } }

    batch += 1
    const pantry = usable.map(resolveIngredient)
    const libraryNames = new Set(RECIPES.map((r) => r.name.toLowerCase()))
    const parsed = ai.recipes.map((raw, i) => toRecipe(raw, i, batch))
    const accepted = parsed.filter((r): r is Recipe => !!r && !libraryNames.has(r.name.toLowerCase()) && isSafeForUser(r, req))
    const ranked = accepted.map((r) => rankRecipe(r, pantry)).filter((r) => r.have.length > 0)

    return {
      ...local,
      recipes: sortRanked([...ranked, ...local.recipes]),
      ai: { status: 'used', count: ranked.length, rejected: ai.recipes.length - ranked.length },
    }
  },
}
