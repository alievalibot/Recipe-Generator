import type { AllergenId } from '../lib/types'

export interface AllergenDef {
  id: AllergenId
  label: string
  /** Words people type for this allergen. */
  keywords: string[]
}

export const ALLERGENS: AllergenDef[] = [
  { id: 'peanut', label: 'Peanut', keywords: ['peanut', 'peanuts', 'groundnut'] },
  { id: 'tree-nuts', label: 'Tree nuts', keywords: ['tree nuts', 'nuts', 'nut', 'cashew', 'almond', 'walnut', 'hazelnut', 'pistachio', 'pecan'] },
  { id: 'egg', label: 'Egg', keywords: ['egg', 'eggs'] },
  { id: 'milk', label: 'Milk', keywords: ['milk', 'dairy', 'lactose', 'cheese', 'butter', 'cream'] },
  { id: 'soy', label: 'Soy', keywords: ['soy', 'soya', 'soybean', 'tofu'] },
  { id: 'wheat', label: 'Wheat / Gluten', keywords: ['wheat', 'gluten', 'flour'] },
  { id: 'fish', label: 'Fish', keywords: ['fish', 'salmon', 'tuna', 'cod'] },
  { id: 'shellfish', label: 'Shellfish', keywords: ['shellfish', 'shrimp', 'prawn', 'prawns', 'crab', 'lobster', 'mollusc', 'oyster', 'crustacean'] },
  { id: 'sesame', label: 'Sesame', keywords: ['sesame', 'tahini'] },
  { id: 'celery', label: 'Celery', keywords: ['celery', 'celeriac'] },
  { id: 'mustard', label: 'Mustard', keywords: ['mustard'] },
]

const byId = new Map(ALLERGENS.map((a) => [a.id, a]))

export const isKnownAllergen = (id: string): id is AllergenId => byId.has(id as AllergenId)

/** Label for a stored allergen value: a known id or a custom term. */
export function allergenLabel(value: string): string {
  const known = byId.get(value as AllergenId)
  if (known) return known.label
  return value.charAt(0).toUpperCase() + value.slice(1)
}

/** Map typed text to a known allergen id, if it names one. */
export function matchAllergen(text: string): AllergenId | undefined {
  const t = text.trim().toLowerCase()
  if (!t) return undefined
  return ALLERGENS.find((a) => a.label.toLowerCase() === t || a.keywords.includes(t))?.id
}

/** Autocomplete options for the allergen input. */
export function searchAllergens(text: string, exclude: string[]): AllergenDef[] {
  const t = text.trim().toLowerCase()
  const pool = ALLERGENS.filter((a) => !exclude.includes(a.id))
  if (!t) return pool
  return pool.filter((a) => a.label.toLowerCase().includes(t) || a.keywords.some((k) => k.startsWith(t)))
}
