import { createContext, useContext, useEffect, useReducer, type Dispatch, type ReactNode } from 'react'
import type { CuisinePref, Diet, Difficulty, GenerationResult, Preferences } from '../lib/types'

export type Screen = 'filters' | 'products' | 'generating' | 'results' | 'change' | 'recipe' | 'done' | 'auth' | 'history'

export interface ResultFilters {
  sort: 'match' | 'time'
  difficulty: Difficulty | 'any'
  maxTime: 0 | 30 | 60
}

export const DEFAULT_RESULT_FILTERS: ResultFilters = { sort: 'match', difficulty: 'any', maxTime: 0 }

export interface AppState {
  screen: Screen
  prefs: Preferences
  ingredients: string[]
  result: GenerationResult | null
  /** Why "Change picks" was opened: after an allergen conflict, or by the user. */
  changeReason: 'conflict' | 'user' | null
  selectedRecipeId: string | null
  query: string
  filters: ResultFilters
  completedRecipeId: string | null
  /** Where to go after signing in or leaving the account screens. */
  returnTo: Screen
  /** Saving the latest result to the signed-in user's history. */
  historySave: 'saving' | 'saved' | 'failed' | null
}

export const DEFAULT_PREFS: Preferences = { diet: 'all', allergens: [], cuisines: ['any'] }

type Action =
  | { type: 'go'; screen: Screen }
  | { type: 'setDiet'; diet: Diet }
  | { type: 'toggleCuisine'; cuisine: CuisinePref }
  | { type: 'addAllergen'; value: string }
  | { type: 'removeAllergen'; value: string }
  | { type: 'addIngredients'; items: string[] }
  | { type: 'editIngredient'; from: string; to: string }
  | { type: 'removeIngredient'; item: string }
  | { type: 'removeIngredients'; items: string[] }
  | { type: 'startGeneration' }
  | { type: 'generationDone'; result: GenerationResult }
  | { type: 'openChange'; reason: 'conflict' | 'user' }
  | { type: 'openRecipe'; id: string }
  | { type: 'complete' }
  | { type: 'newSession' }
  | { type: 'setQuery'; query: string }
  | { type: 'setFilters'; filters: ResultFilters }
  | { type: 'openAccount'; screen: 'auth' | 'history' }
  | { type: 'restoreFromHistory'; result: GenerationResult }
  | { type: 'historySave'; status: AppState['historySave'] }

const STORAGE_KEY = 'recipe-generator:v1'

function load(): Pick<AppState, 'prefs' | 'ingredients'> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { prefs: DEFAULT_PREFS, ingredients: [] }
    const data = JSON.parse(raw)
    const diet: Diet = ['all', 'vegetarian', 'vegan'].includes(data?.prefs?.diet) ? data.prefs.diet : 'all'
    const allergens = Array.isArray(data?.prefs?.allergens) ? data.prefs.allergens.filter((a: unknown) => typeof a === 'string') : []
    const cuisines = Array.isArray(data?.prefs?.cuisines) && data.prefs.cuisines.length ? data.prefs.cuisines : ['any']
    const ingredients = Array.isArray(data?.ingredients) ? data.ingredients.filter((a: unknown) => typeof a === 'string') : []
    return { prefs: { diet, allergens, cuisines }, ingredients }
  } catch {
    return { prefs: DEFAULT_PREFS, ingredients: [] }
  }
}

function save(state: AppState) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ prefs: state.prefs, ingredients: state.ingredients }))
  } catch {
    // Storage unavailable (private mode, sandboxed frame): the app still works for this visit.
  }
}

function init(): AppState {
  return {
    screen: 'filters',
    ...load(),
    result: null,
    changeReason: null,
    selectedRecipeId: null,
    query: '',
    filters: DEFAULT_RESULT_FILTERS,
    completedRecipeId: null,
    returnTo: 'filters',
    historySave: null,
  }
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'go':
      return { ...state, screen: action.screen }
    case 'setDiet':
      return { ...state, prefs: { ...state.prefs, diet: action.diet } }
    case 'toggleCuisine': {
      const { cuisine } = action
      let next: CuisinePref[]
      if (cuisine === 'any') next = ['any']
      else {
        const current = state.prefs.cuisines.filter((c) => c !== 'any')
        next = current.includes(cuisine) ? current.filter((c) => c !== cuisine) : [...current, cuisine]
        if (!next.length) next = ['any']
      }
      return { ...state, prefs: { ...state.prefs, cuisines: next } }
    }
    case 'addAllergen':
      if (state.prefs.allergens.some((a) => same(a, action.value))) return state
      return { ...state, prefs: { ...state.prefs, allergens: [...state.prefs.allergens, action.value] } }
    case 'removeAllergen':
      return { ...state, prefs: { ...state.prefs, allergens: state.prefs.allergens.filter((a) => a !== action.value) } }
    case 'addIngredients': {
      const next = [...state.ingredients]
      for (const item of action.items) if (!next.some((n) => same(n, item))) next.push(item)
      return { ...state, ingredients: next }
    }
    case 'editIngredient':
      return { ...state, ingredients: state.ingredients.map((i) => (i === action.from ? action.to : i)) }
    case 'removeIngredient':
      return { ...state, ingredients: state.ingredients.filter((i) => i !== action.item) }
    case 'removeIngredients':
      return { ...state, ingredients: state.ingredients.filter((i) => !action.items.includes(i)) }
    case 'startGeneration':
      return { ...state, screen: 'generating', query: '', filters: DEFAULT_RESULT_FILTERS, historySave: null }
    case 'generationDone':
      return action.result.status === 'conflict'
        ? { ...state, result: action.result, screen: 'change', changeReason: 'conflict' }
        : { ...state, result: action.result, screen: 'results', changeReason: null }
    case 'openChange':
      return { ...state, screen: 'change', changeReason: action.reason }
    case 'openRecipe':
      return { ...state, screen: 'recipe', selectedRecipeId: action.id }
    case 'complete':
      return { ...state, screen: 'done', completedRecipeId: state.selectedRecipeId }
    case 'newSession':
      // Preferences stay saved; the ingredient list and results start fresh.
      return { ...init(), prefs: state.prefs, ingredients: [] }
    case 'setQuery':
      return { ...state, query: action.query }
    case 'setFilters':
      return { ...state, filters: action.filters }
    case 'openAccount': {
      // Remember the flow screen to return to (not another account screen).
      const fromAccount = state.screen === 'auth' || state.screen === 'history'
      return { ...state, screen: action.screen, returnTo: fromAccount ? state.returnTo : state.screen }
    }
    case 'restoreFromHistory': {
      const { input } = action.result
      return {
        ...state,
        screen: 'results',
        result: action.result,
        prefs: input.preferences,
        ingredients: input.ingredients,
        changeReason: null,
        query: '',
        filters: DEFAULT_RESULT_FILTERS,
        historySave: null,
      }
    }
    case 'historySave':
      return { ...state, historySave: action.status }
  }
}

const StoreContext = createContext<{ state: AppState; dispatch: Dispatch<Action> } | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, init)
  useEffect(() => {
    save(state)
  }, [state.prefs, state.ingredients]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [state.screen])
  return <StoreContext.Provider value={{ state, dispatch }}>{children}</StoreContext.Provider>
}

export function useStore() {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('useStore must be used inside StoreProvider')
  return ctx
}
