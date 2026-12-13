import { INGREDIENTS } from '../data/ingredients'
import type { IngredientInfo, ResolvedIngredient } from './types'

const UNITS = /^(\d+([.,/]\d+)?\s*)?(g|kg|ml|l|oz|lb|lbs|cups?|tbsp|tsp|cloves?|pieces?|pcs|cans?|tins?|bunch(es)?|handfuls?|x)?\s+/i

/** Lowercase, trim and drop a leading quantity such as "2", "200 g" or "3 cloves". */
export function normalize(text: string): string {
  let t = text.toLowerCase().replace(/[•·*]/g, ' ').replace(/\s+/g, ' ').trim()
  t = t.replace(/^[-–]\s*/, '').replace(/[.;:]+$/, '')
  if (/^\d/.test(t)) t = t.replace(UNITS, '')
  return t.trim()
}

function singular(t: string): string[] {
  const out = [t]
  if (t.endsWith('oes')) out.push(t.slice(0, -2))
  if (t.endsWith('ies')) out.push(t.slice(0, -3) + 'y')
  if (t.endsWith('es')) out.push(t.slice(0, -2))
  if (t.endsWith('s')) out.push(t.slice(0, -1))
  return out
}

const LOOKUP = new Map<string, IngredientInfo>()
for (const ing of INGREDIENTS) {
  for (const key of [ing.id, ing.name, ...ing.aliases]) {
    const k = key.toLowerCase().replace(/-/g, ' ')
    if (!LOOKUP.has(k)) LOOKUP.set(k, ing)
  }
}

export function findIngredient(text: string): IngredientInfo | undefined {
  const t = normalize(text)
  for (const candidate of singular(t)) {
    const hit = LOOKUP.get(candidate)
    if (hit) return hit
  }
  return undefined
}

/**
 * Looser lookup for names written by the AI ("long-grain rice", "boneless chicken thighs"):
 * tries without hyphens, then drops leading words. Use for matching only; allergen checks
 * must also look at the full name.
 */
export function findIngredientLoose(text: string): IngredientInfo | undefined {
  const t = normalize(text).replace(/-/g, ' ')
  const exact = findIngredient(t)
  if (exact) return exact
  const words = t.split(' ')
  for (let i = 1; i < words.length; i++) {
    const hit = findIngredient(words.slice(i).join(' '))
    if (hit) return hit
  }
  return undefined
}

export function resolveIngredient(raw: string): ResolvedIngredient {
  const info = findIngredient(raw)
  return { raw, info, key: info ? info.id : normalize(raw) }
}

/** Display form for a typed ingredient: catalog name when known, otherwise capitalised text. */
export function displayName(raw: string): string {
  const info = findIngredient(raw)
  if (info) return info.name
  const t = normalize(raw)
  return t.charAt(0).toUpperCase() + t.slice(1)
}

/** Split pasted or typed text into ingredient entries on commas, semicolons and line breaks. */
export function splitIngredients(text: string): string[] {
  return text
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean)
}

export type IngredientError = 'empty' | 'too-long' | 'invalid' | 'duplicate' | 'limit'

export const INGREDIENT_LIMIT = 30

export function validateIngredient(raw: string, existing: string[]): IngredientError | null {
  const t = normalize(raw)
  if (!t) return 'empty'
  if (t.length > 40) return 'too-long'
  if (!/[a-z]/i.test(t)) return 'invalid'
  const key = resolveIngredient(raw).key
  if (existing.some((e) => resolveIngredient(e).key === key)) return 'duplicate'
  if (existing.length >= INGREDIENT_LIMIT) return 'limit'
  return null
}

export const INGREDIENT_ERRORS: Record<IngredientError, string> = {
  empty: 'Type an ingredient first.',
  'too-long': 'Keep each ingredient under 40 characters.',
  invalid: 'Ingredients need at least one letter.',
  duplicate: 'is already in your list.',
  limit: `You can add up to ${INGREDIENT_LIMIT} ingredients.`,
}

/** Catalog matches for autocomplete (excludes pantry staples and items already added). */
export function searchIngredients(text: string, existing: string[], limit = 6): IngredientInfo[] {
  const t = normalize(text)
  if (t.length < 2) return []
  const taken = new Set(existing.map((e) => resolveIngredient(e).key))
  const starts: IngredientInfo[] = []
  const contains: IngredientInfo[] = []
  for (const ing of INGREDIENTS) {
    if (ing.pantry || taken.has(ing.id)) continue
    const names = [ing.name.toLowerCase(), ...ing.aliases]
    if (names.some((n) => n.startsWith(t))) starts.push(ing)
    else if (names.some((n) => n.includes(t))) contains.push(ing)
  }
  return [...starts, ...contains].slice(0, limit)
}
