import type { GenerationResult, Preferences } from '../types'
import { localEngine } from './local'
import { openaiEngine } from './openai'

export interface GenerationRequest {
  ingredients: string[]
  preferences: Preferences
}

/**
 * A recipe engine turns ingredients + preferences into ranked recipes.
 *
 * - `localEngine`: rule-based matching over the built-in library, no network.
 * - `openaiEngine`: library matches + AI-generated recipes from POST /api/recipes
 *   (server/openai.ts holds the key). Falls back to the library if the API is
 *   missing, unconfigured or fails. Every AI recipe is re-checked on the client
 *   against the same diet and allergen rules as library recipes.
 */
export interface RecipeEngine {
  name: string
  generate(req: GenerationRequest): Promise<GenerationResult>
}

export function getEngine(): RecipeEngine {
  return import.meta.env.VITE_RECIPE_ENGINE === 'local' ? localEngine : openaiEngine
}
