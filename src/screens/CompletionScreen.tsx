import { Icon } from '../components/Icon'
import { RecipeImage } from '../components/RecipeImage'
import { Button } from '../components/ui'
import { RECIPE_BY_ID } from '../data/recipes'
import { useStore } from '../state/store'
import { useAuth } from '../state/auth'

export function CompletionScreen() {
  const { state, dispatch } = useStore()
  const auth = useAuth()
  const id = state.completedRecipeId
  const recipe = id ? (state.result?.recipes.find((r) => r.recipe.id === id)?.recipe ?? RECIPE_BY_ID.get(id)) : undefined

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center px-6 py-10 text-center">
      <span className="grid size-16 place-items-center rounded-full bg-sage-600 text-white">
        <Icon name="check" size={30} strokeWidth={2.5} />
      </span>
      <h1 className="mt-6 text-2xl font-semibold">Enjoy your meal</h1>
      <p className="mt-2 text-[15px] text-ink-soft">
        {recipe ? (
          <>
            You've finished <span className="font-medium text-ink">{recipe.name}</span>.
          </>
        ) : (
          'Your session is complete.'
        )}{' '}
        Your filters are saved for next time.
      </p>
      {recipe && (
        <div className="mt-6 flex w-full items-center gap-3 rounded-2xl border border-line bg-surface p-3 text-left">
          <RecipeImage src={recipe.image} alt="" className="size-16 shrink-0 rounded-xl object-cover" />
          <div className="min-w-0">
            <p className="truncate font-semibold">{recipe.name}</p>
            <p className="text-[13px] text-muted">
              {recipe.servings} servings · {recipe.difficulty}
            </p>
          </div>
        </div>
      )}
      <Button full className="mt-8" icon="refresh" onClick={() => dispatch({ type: 'newSession' })}>
        Generate another recipe
      </Button>
      {auth.status === 'signedIn' && (
        <Button full variant="secondary" className="mt-3" icon="history" onClick={() => dispatch({ type: 'openAccount', screen: 'history' })}>
          View your history
        </Button>
      )}
    </main>
  )
}
