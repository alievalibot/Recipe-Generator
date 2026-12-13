import { ALLERGENS, allergenLabel, isKnownAllergen } from '../data/allergens'
import { normalize, resolveIngredient } from './ingredients'
import type { AnimalSource, Diet, IngredientConflict, IngredientInfo, Preferences, ResolvedIngredient } from './types'

const NOT_VEGETARIAN: AnimalSource[] = ['meat', 'fish', 'shellfish']

const ANIMAL_TEXT: Record<AnimalSource, string> = {
  meat: 'meat',
  fish: 'fish',
  shellfish: 'shellfish',
  dairy: 'a dairy product',
  egg: 'an egg product',
  honey: 'an animal product',
}

export function violatesDiet(info: IngredientInfo | undefined, diet: Diet): boolean {
  if (!info?.animal || diet === 'all') return false
  if (diet === 'vegetarian') return NOT_VEGETARIAN.includes(info.animal)
  return true
}

const stem = (w: string) => w.replace(/ies$/, 'y').replace(/(es|s)$/, '')
/** Drop "egg-free", "dairy free" etc. so they don't count as containing egg or dairy. */
const dropFree = (t: string) => t.toLowerCase().replace(/\b[a-z]+[- ]free\b/g, ' ')
const stemText = (t: string) => t.toLowerCase().trim().split(/\s+/).map(stem).join(' ')

function textMatches(term: string, haystacks: string[]): boolean {
  const t = stemText(term)
  if (t.length < 3) return false
  // Match at a word start so "egg" doesn't match "veggie".
  return haystacks.some((h) => ` ${stemText(dropFree(h))}`.includes(` ${t}`))
}

/** Declared allergens (ids or custom terms) that this ingredient definitely contains. */
export function ingredientAllergens(item: ResolvedIngredient, allergens: string[]): string[] {
  const names = [normalize(item.raw), ...(item.info ? [item.info.name.toLowerCase(), ...item.info.aliases] : [])]
  return allergens.filter((a) => {
    if (isKnownAllergen(a)) {
      if (item.info) return item.info.allergens.includes(a)
      // Unknown ingredient: fall back to allergen keywords in its name.
      const def = ALLERGENS.find((d) => d.id === a)!
      return def.keywords.some((k) => textMatches(k, names))
    }
    return textMatches(a, names)
  })
}

export function detectConflicts(ingredients: string[], prefs: Preferences): IngredientConflict[] {
  const out: IngredientConflict[] = []
  for (const raw of ingredients) {
    const item = resolveIngredient(raw)
    const hits = ingredientAllergens(item, prefs.allergens)
    if (hits.length) {
      const names = hits.map(allergenLabel).join(', ')
      out.push({
        ingredient: raw,
        kind: 'allergen',
        allergens: hits,
        reason: `Contains ${names}, which you listed as ${hits.length > 1 ? 'allergens' : 'an allergen'}.`,
      })
      continue
    }
    if (violatesDiet(item.info, prefs.diet)) {
      const what = ANIMAL_TEXT[item.info!.animal!]
      out.push({
        ingredient: raw,
        kind: 'diet',
        allergens: [],
        reason: `${item.info!.name} is ${what}, so it doesn't fit a ${prefs.diet} diet. It won't be used for matching.`,
      })
    }
  }
  return out
}

/** Ingredients we could not find in the catalog, so they can't be checked for allergens. */
export function unverifiedIngredients(ingredients: string[]): string[] {
  return ingredients.filter((raw) => !resolveIngredient(raw).info)
}

/** Words that mark an unrecognised ingredient as non-vegetarian / non-vegan. */
const MEAT_WORDS = ['beef', 'pork', 'chicken', 'lamb', 'veal', 'turkey', 'duck', 'bacon', 'ham', 'sausage', 'chorizo', 'salami', 'prosciutto', 'pancetta', 'gelatin', 'gelatine', 'lard', 'anchovy', 'fish', 'tuna', 'salmon', 'cod', 'shrimp', 'prawn', 'crab', 'lobster', 'squid', 'clam', 'mussel', 'oyster', 'bonito', 'dashi']
const ANIMAL_WORDS = [...MEAT_WORDS, 'egg', 'milk', 'cheese', 'butter', 'cream', 'yogurt', 'yoghurt', 'honey', 'ghee', 'whey', 'mayonnaise', 'parmesan', 'feta', 'ricotta', 'mozzarella']

export function nameViolatesDiet(name: string, diet: Diet): boolean {
  if (diet === 'all') return false
  const words = diet === 'vegan' ? ANIMAL_WORDS : MEAT_WORDS
  const tokens = dropFree(name).split(/[^a-z]+/).filter(Boolean).map(stem)
  return words.some((w) => tokens.includes(stem(w)))
}
