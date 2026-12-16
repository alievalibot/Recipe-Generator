import { useStore } from './state/store'
import { FiltersScreen } from './screens/FiltersScreen'
import { ProductsScreen } from './screens/ProductsScreen'
import { GeneratingScreen } from './screens/GeneratingScreen'
import { ResultsScreen } from './screens/ResultsScreen'
import { ChangePicksScreen } from './screens/ChangePicksScreen'
import { RecipeScreen } from './screens/RecipeScreen'
import { CompletionScreen } from './screens/CompletionScreen'
import { AuthScreen } from './screens/AuthScreen'
import { HistoryScreen } from './screens/HistoryScreen'

export function App() {
  const { state } = useStore()
  switch (state.screen) {
    case 'filters':
      return <FiltersScreen />
    case 'products':
      return <ProductsScreen />
    case 'generating':
      return <GeneratingScreen />
    case 'results':
      return <ResultsScreen />
    case 'change':
      return <ChangePicksScreen />
    case 'recipe':
      return <RecipeScreen />
    case 'done':
      return <CompletionScreen />
    case 'auth':
      return <AuthScreen />
    case 'history':
      return <HistoryScreen />
  }
}
