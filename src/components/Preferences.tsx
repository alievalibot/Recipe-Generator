import { useId, useRef, useState } from 'react'
import { allergenLabel, matchAllergen, searchAllergens } from '../data/allergens'
import { CUISINES } from '../data/recipes'
import { useStore } from '../state/store'
import type { Diet } from '../lib/types'
import { Icon } from './Icon'
import { FieldError, Section, Segmented, Tag, cx } from './ui'
import { RecipeImage } from './RecipeImage'

const DIETS: { value: Diet; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'vegetarian', label: 'Vegetarian' },
  { value: 'vegan', label: 'Vegan' },
]

export function DietPicker() {
  const { state, dispatch } = useStore()
  return (
    <Section title="Dietary preference" id="diet-title">
      <Segmented label="Dietary preference" value={state.prefs.diet} options={DIETS} onChange={(diet) => dispatch({ type: 'setDiet', diet })} />
    </Section>
  )
}

export function CuisinePicker() {
  const { state, dispatch } = useStore()
  const selected = state.prefs.cuisines
  const collage = CUISINES.filter((c) => c.image).map((c) => c.image!)
  return (
    <Section title="Cuisine" hint="Pick one or more, or leave it on Any." id="cuisine-title">
      <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-5">
        {CUISINES.map((c) => {
          const active = selected.includes(c.id)
          return (
            <button
              key={c.id}
              type="button"
              aria-pressed={active}
              onClick={() => dispatch({ type: 'toggleCuisine', cuisine: c.id })}
              className={cx(
                'group relative overflow-hidden rounded-xl border bg-surface text-left transition-colors',
                active ? 'border-sage-600 ring-1 ring-sage-600' : 'border-line hover:border-line-strong',
              )}
            >
              <div className="aspect-[4/3] w-full overflow-hidden bg-sage-50">
                {c.image ? (
                  <RecipeImage src={c.image} alt="" className="size-full object-cover" />
                ) : (
                  <div className="grid size-full grid-cols-2 gap-px">
                    {collage.map((src) => (
                      <RecipeImage key={src} src={src} alt="" className="size-full object-cover" />
                    ))}
                  </div>
                )}
              </div>
              <span
                className={cx(
                  'absolute right-1.5 top-1.5 grid size-5 place-items-center rounded-full border-2',
                  active ? 'border-white bg-sage-600 text-white' : 'border-white/90 bg-black/20',
                )}
              >
                {active && <Icon name="check" size={11} strokeWidth={3} />}
              </span>
              <span className="block px-1.5 py-2 text-center text-[13px] font-medium leading-tight">{c.label}</span>
            </button>
          )
        })}
      </div>
    </Section>
  )
}

export function AllergenInput({ highlight = [] }: { highlight?: string[] }) {
  const { state, dispatch } = useStore()
  const allergens = state.prefs.allergens
  const [text, setText] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [hint, setHint] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const listId = useId()
  const errorId = useId()

  const options = searchAllergens(text, allergens)

  function add(value: string) {
    const t = value.trim()
    setHint(null)
    if (!t) return
    const known = matchAllergen(t)
    if (!known) {
      if (t.length < 2) return setError('Enter at least 2 characters.')
      if (!/^[a-z][a-z\s'-]*$/i.test(t)) return setError('Use letters only.')
    }
    const val = known ?? t.toLowerCase()
    if (allergens.includes(val)) return setError(`${allergenLabel(val)} is already added.`)
    dispatch({ type: 'addAllergen', value: val })
    if (!known) setHint(`"${allergenLabel(val)}" isn't a standard allergen. We'll match it against ingredient names.`)
    setText('')
    setError(null)
    setActive(0)
    setOpen(false)
    inputRef.current?.focus()
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setOpen(true)
      setActive((a) => Math.min(a + 1, options.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => Math.max(a - 1, 0))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (open && text && options[active]) add(options[active].id)
      else add(text)
    } else if (e.key === 'Escape') {
      setOpen(false)
    } else if (e.key === 'Backspace' && !text && allergens.length) {
      dispatch({ type: 'removeAllergen', value: allergens[allergens.length - 1] })
    }
  }

  const showList = open && options.length > 0

  return (
    <Section title="Allergies" hint="We'll leave out recipes containing these." id="allergy-title">
      <div className="relative">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Icon name="search" size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input
              ref={inputRef}
              value={text}
              onChange={(e) => {
                setText(e.target.value)
                setOpen(true)
                setActive(0)
                setError(null)
              }}
              onClick={() => setOpen(true)}
              onBlur={() => setTimeout(() => setOpen(false), 120)}
              onKeyDown={onKeyDown}
              placeholder="Add an allergen, e.g. Peanut"
              role="combobox"
              aria-expanded={showList}
              aria-controls={listId}
              aria-autocomplete="list"
              aria-activedescendant={showList ? `${listId}-${active}` : undefined}
              aria-invalid={!!error}
              aria-describedby={error ? errorId : undefined}
              aria-label="Add an allergen"
              className={cx(
                'h-12 w-full rounded-xl border bg-surface pl-10 pr-3 text-base outline-none placeholder:text-muted focus:border-sage-500',
                error ? 'border-danger-600' : 'border-line',
              )}
            />
          </div>
          <button
            type="button"
            onClick={() => add(text)}
            disabled={!text.trim()}
            className="h-12 rounded-xl border border-line-strong bg-surface px-4 text-sm font-semibold text-ink hover:bg-sage-50 disabled:opacity-40"
          >
            Add
          </button>
        </div>
        {showList && (
          <ul id={listId} role="listbox" className="absolute inset-x-0 top-14 z-30 max-h-64 overflow-auto rounded-xl border border-line bg-surface p-1 shadow-lg shadow-black/5">
            {options.map((o, idx) => (
              <li
                key={o.id}
                id={`${listId}-${idx}`}
                role="option"
                aria-selected={idx === active}
                onMouseDown={(e) => {
                  e.preventDefault()
                  add(o.id)
                }}
                onMouseEnter={() => setActive(idx)}
                className={cx('flex min-h-11 cursor-pointer items-center rounded-lg px-3 text-[15px]', idx === active && 'bg-sage-50')}
              >
                {o.label}
              </li>
            ))}
          </ul>
        )}
      </div>
      {error && <FieldError id={errorId}>{error}</FieldError>}
      {hint && !error && <p className="text-[13px] text-muted">{hint}</p>}
      {allergens.length > 0 ? (
        <div className="flex flex-wrap gap-2" aria-label="Selected allergens">
          {allergens.map((a) => (
            <Tag
              key={a}
              tone={highlight.includes(a) ? 'danger' : 'warn'}
              onRemove={() => dispatch({ type: 'removeAllergen', value: a })}
              removeLabel={`Remove ${allergenLabel(a)}`}
            >
              {allergenLabel(a)}
            </Tag>
          ))}
        </div>
      ) : (
        <p className="text-[13px] text-muted">No allergies added.</p>
      )}
    </Section>
  )
}
