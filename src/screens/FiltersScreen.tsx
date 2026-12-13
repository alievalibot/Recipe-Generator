import { AllergenInput, CuisinePicker, DietPicker } from '../components/Preferences'
import { ScreenLayout } from '../components/ScreenLayout'
import { Button } from '../components/ui'
import { useStore } from '../state/store'

export function FiltersScreen() {
  const { dispatch } = useStore()
  return (
    <ScreenLayout
      eyebrow="Step 1 of 2"
      title="Filters"
      footer={
        <Button full onClick={() => dispatch({ type: 'go', screen: 'products' })}>
          Next
        </Button>
      }
    >
      <div className="space-y-7">
        <p className="text-[15px] text-ink-soft">Set your preferences once. We'll use them every time you generate recipes.</p>
        <DietPicker />
        <AllergenInput />
        <CuisinePicker />
      </div>
    </ScreenLayout>
  )
}
