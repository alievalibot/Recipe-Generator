import { useEffect, useRef, useState } from 'react'
import { DEFAULT_RESULT_FILTERS, type ResultFilters } from '../state/store'
import { Icon } from './Icon'
import { Button, Segmented } from './ui'

export function FilterSheet({ value, onApply, onClose }: { value: ResultFilters; onApply: (f: ResultFilters) => void; onClose: () => void }) {
  const [draft, setDraft] = useState(value)
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    panelRef.current?.focus()
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [onClose])

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      <button type="button" aria-label="Close filters" className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="sheet-title"
        className="relative w-full max-w-md rounded-t-2xl border border-line bg-canvas p-5 pb-[max(env(safe-area-inset-bottom),20px)] outline-none sm:rounded-2xl"
      >
        <div className="mb-5 flex items-center justify-between">
          <h2 id="sheet-title" className="text-lg font-semibold">
            Filter results
          </h2>
          <button type="button" onClick={onClose} aria-label="Close" className="-mr-2 grid size-10 place-items-center rounded-full hover:bg-black/5">
            <Icon name="close" />
          </button>
        </div>
        <div className="space-y-5">
          <div className="space-y-2">
            <p className="text-sm font-semibold">Sort by</p>
            <Segmented
              label="Sort by"
              value={draft.sort}
              onChange={(sort) => setDraft({ ...draft, sort })}
              options={[
                { value: 'match', label: 'Best match' },
                { value: 'time', label: 'Quickest' },
              ]}
            />
          </div>
          <div className="space-y-2">
            <p className="text-sm font-semibold">Difficulty</p>
            <Segmented
              label="Difficulty"
              value={draft.difficulty}
              onChange={(difficulty) => setDraft({ ...draft, difficulty })}
              options={[
                { value: 'any', label: 'Any' },
                { value: 'Easy', label: 'Easy' },
                { value: 'Medium', label: 'Medium' },
                { value: 'Hard', label: 'Hard' },
              ]}
            />
          </div>
          <div className="space-y-2">
            <p className="text-sm font-semibold">Total time</p>
            <Segmented
              label="Total time"
              value={String(draft.maxTime) as '0' | '30' | '60'}
              onChange={(v) => setDraft({ ...draft, maxTime: Number(v) as 0 | 30 | 60 })}
              options={[
                { value: '0', label: 'Any' },
                { value: '30', label: '≤ 30 min' },
                { value: '60', label: '≤ 60 min' },
              ]}
            />
          </div>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-2">
          <Button variant="secondary" onClick={() => setDraft(DEFAULT_RESULT_FILTERS)}>
            Reset
          </Button>
          <Button onClick={() => onApply(draft)}>Show results</Button>
        </div>
      </div>
    </div>
  )
}
