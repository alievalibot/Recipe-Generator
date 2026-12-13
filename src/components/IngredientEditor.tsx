import { useId, useState } from 'react'
import { SUGGESTED_INGREDIENTS } from '../data/ingredients'
import {
  INGREDIENT_ERRORS,
  displayName,
  resolveIngredient,
  searchIngredients,
  splitIngredients,
  validateIngredient,
} from '../lib/ingredients'
import { unverifiedIngredients } from '../lib/conflicts'
import type { IngredientConflict } from '../lib/types'
import { useStore } from '../state/store'
import { Icon } from './Icon'
import { Button, FieldError, Notice, Tag, cx } from './ui'

/** Turn typed text into ingredient names, collecting validation messages. */
export function parseDraft(text: string, existing: string[]): { added: string[]; errors: string[] } {
  const added: string[] = []
  const errors: string[] = []
  for (const part of splitIngredients(text)) {
    const err = validateIngredient(part, [...existing, ...added])
    if (err === 'duplicate') errors.push(`${displayName(part)} ${INGREDIENT_ERRORS.duplicate}`)
    else if (err) errors.push(INGREDIENT_ERRORS[err])
    else added.push(displayName(part))
  }
  return { added, errors: [...new Set(errors)] }
}

export function IngredientEditor({
  draft,
  setDraft,
  conflicts,
  error,
  setError,
  showSuggestions = true,
}: {
  draft: string
  setDraft: (v: string) => void
  conflicts: IngredientConflict[]
  error: string | null
  setError: (v: string | null) => void
  showSuggestions?: boolean
}) {
  const { state, dispatch } = useStore()
  const items = state.ingredients
  const inputId = useId()
  const errorId = useId()

  function commit(text: string) {
    const { added, errors } = parseDraft(text, items)
    if (added.length) dispatch({ type: 'addIngredients', items: added })
    setError(errors.length ? errors.join(' ') : null)
  }

  function onChange(value: string) {
    // Auto-separate on commas, semicolons and line breaks; keep the unfinished last part.
    if (/[,;\n]/.test(value)) {
      const lastSep = Math.max(value.lastIndexOf(','), value.lastIndexOf(';'), value.lastIndexOf('\n'))
      commit(value.slice(0, lastSep))
      setDraft(value.slice(lastSep + 1).trimStart())
    } else {
      setDraft(value)
      if (error) setError(null)
    }
  }

  const current = draft.trim()
  const matches = current ? searchIngredients(current, items) : []
  const taken = new Set(items.map((i) => resolveIngredient(i).key))
  const suggestions = SUGGESTED_INGREDIENTS.filter((s) => !taken.has(resolveIngredient(s).key))
  const conflictOf = (item: string) => conflicts.find((c) => c.ingredient === item)
  const unverified = unverifiedIngredients(items)

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <label htmlFor={inputId} className="text-[15px] font-semibold">
          Add ingredients
        </label>
        <p className="text-[13px] text-muted">Type or paste a list. Separate items with commas or new lines.</p>
        <div className="relative">
          <textarea
            id={inputId}
            value={draft}
            rows={3}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                if (current) {
                  commit(current)
                  setDraft('')
                }
              }
            }}
            placeholder="Tomato, spinach, rice, chicken…"
            aria-invalid={!!error}
            aria-describedby={error ? errorId : undefined}
            className={cx(
              'block w-full resize-none rounded-xl border bg-surface px-3.5 py-3 pr-20 text-base leading-relaxed outline-none placeholder:text-muted focus:border-sage-500',
              error ? 'border-danger-600' : 'border-line',
            )}
          />
          <button
            type="button"
            onClick={() => {
              commit(current)
              setDraft('')
            }}
            disabled={!current}
            className="absolute bottom-2.5 right-2.5 h-9 rounded-lg bg-sage-600 px-3.5 text-sm font-semibold text-white hover:bg-sage-700 disabled:bg-line-strong disabled:text-white"
          >
            Add
          </button>
        </div>
        {error && <FieldError id={errorId}>{error}</FieldError>}
      </div>

      {showSuggestions && (matches.length > 0 || suggestions.length > 0) && (
        <div className="space-y-2">
          <p className="text-[13px] font-medium text-muted">{matches.length ? 'Matching ingredients' : 'Suggested'}</p>
          <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
            {(matches.length ? matches.map((m) => m.name) : suggestions).map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => {
                  dispatch({ type: 'addIngredients', items: [name] })
                  if (matches.length) setDraft('')
                  setError(null)
                }}
                className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-full border border-dashed border-line-strong bg-surface px-3 text-sm text-ink-soft hover:border-sage-500 hover:text-sage-700"
              >
                <Icon name="plus" size={14} />
                {name}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-2">
        <div className="flex items-baseline justify-between">
          <p className="text-[15px] font-semibold">Your ingredients</p>
          <span className="text-[13px] text-muted">{items.length} added</span>
        </div>
        {items.length === 0 ? (
          <div className="rounded-xl border border-dashed border-line-strong px-4 py-6 text-center text-sm text-muted">
            Nothing added yet. Type above or tap a suggestion.
          </div>
        ) : (
          <ul className="flex flex-wrap gap-2" aria-label="Your ingredients">
            {items.map((item) => (
              <li key={item}>
                <IngredientTag item={item} items={items} conflict={conflictOf(item)} />
              </li>
            ))}
          </ul>
        )}
        {items.length > 0 && <p className="text-xs text-muted">Tap an ingredient to edit it.</p>}
      </div>

      {unverified.length > 0 && (
        <Notice tone="info" title="Some ingredients aren't in our list">
          <p>
            {unverified.join(', ')} will be matched by name only, and we can't check {unverified.length > 1 ? 'them' : 'it'} for
            allergens. Check labels yourself.
          </p>
        </Notice>
      )}
    </div>
  )
}

function IngredientTag({ item, items, conflict }: { item: string; items: string[]; conflict?: IngredientConflict }) {
  const { dispatch } = useStore()
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState(item)
  const [err, setErr] = useState<string | null>(null)

  function save() {
    const t = value.trim()
    if (!t) {
      dispatch({ type: 'removeIngredient', item })
      return
    }
    const others = items.filter((i) => i !== item)
    const e = validateIngredient(t, others)
    if (e && e !== 'limit') {
      setErr(e === 'duplicate' ? `${displayName(t)} ${INGREDIENT_ERRORS.duplicate}` : INGREDIENT_ERRORS[e])
      return
    }
    dispatch({ type: 'editIngredient', from: item, to: displayName(t) })
    setEditing(false)
    setErr(null)
  }

  if (editing) {
    return (
      <span className="inline-flex flex-col gap-1">
        <input
          autoFocus
          value={value}
          aria-label={`Edit ${item}`}
          onChange={(e) => setValue(e.target.value)}
          onBlur={save}
          onKeyDown={(e) => {
            if (e.key === 'Enter') save()
            if (e.key === 'Escape') {
              setValue(item)
              setEditing(false)
              setErr(null)
            }
          }}
          className="h-9 w-40 rounded-full border border-sage-500 bg-surface px-3 text-base outline-none"
        />
        {err && <span className="text-xs font-medium text-danger-600">{err}</span>}
      </span>
    )
  }

  const tone = conflict ? (conflict.kind === 'allergen' ? 'danger' : 'warn') : 'neutral'
  return (
    <span className="inline-flex">
      <Tag tone={tone} icon={conflict ? 'alert' : undefined} onRemove={() => dispatch({ type: 'removeIngredient', item })} removeLabel={`Remove ${item}`}>
        <button
          type="button"
          onClick={() => {
            setValue(item)
            setEditing(true)
          }}
          className="text-left"
          aria-label={`Edit ${item}${conflict ? ` (${conflict.kind} conflict)` : ''}`}
        >
          {item}
        </button>
      </Tag>
    </span>
  )
}

/** Inline list of conflicting ingredients, each with a reason and a Remove action. */
export function ConflictList({ conflicts, title, intro }: { conflicts: IngredientConflict[]; title: string; intro?: string }) {
  const { dispatch } = useStore()
  if (!conflicts.length) return null
  const allergen = conflicts.some((c) => c.kind === 'allergen')
  return (
    <Notice tone={allergen ? 'danger' : 'warn'} title={title}>
      {intro && <p>{intro}</p>}
      <ul className="mt-2 space-y-2">
        {conflicts.map((c) => (
          <li key={c.ingredient} className="flex items-start justify-between gap-3 rounded-lg bg-white/70 p-2.5">
            <div className="min-w-0">
              <p className="font-semibold text-ink">{c.ingredient}</p>
              <p className="text-ink-soft">{c.reason}</p>
            </div>
            <Button variant="danger" onClick={() => dispatch({ type: 'removeIngredient', item: c.ingredient })} aria-label={`Remove ${c.ingredient}`}>
              Remove
            </Button>
          </li>
        ))}
      </ul>
      {conflicts.length > 1 && (
        <button
          type="button"
          onClick={() => dispatch({ type: 'removeIngredients', items: conflicts.map((c) => c.ingredient) })}
          className="mt-2 min-h-9 text-[13px] font-semibold underline underline-offset-2"
        >
          Remove all {conflicts.length}
        </button>
      )}
    </Notice>
  )
}
