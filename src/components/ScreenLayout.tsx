import type { ReactNode } from 'react'
import { Icon } from './Icon'
import { cx } from './ui'

export function ScreenLayout({
  title,
  eyebrow,
  onBack,
  backLabel = 'Back',
  right,
  footer,
  wide,
  children,
}: {
  title: string
  eyebrow?: string
  onBack?: () => void
  backLabel?: string
  right?: ReactNode
  footer?: ReactNode
  wide?: boolean
  children: ReactNode
}) {
  const width = wide ? 'max-w-5xl' : 'max-w-xl'
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-20 border-b border-line bg-canvas/95 pt-[env(safe-area-inset-top)] backdrop-blur-sm">
        <div className={cx('mx-auto flex h-14 w-full items-center gap-2 px-4', width)}>
          {onBack ? (
            <button
              type="button"
              onClick={onBack}
              aria-label={backLabel}
              className="-ml-2 grid size-11 shrink-0 place-items-center rounded-full text-ink hover:bg-black/5"
            >
              <Icon name="back" size={22} />
            </button>
          ) : (
            <span className="w-1" />
          )}
          <div className="min-w-0 flex-1">
            {eyebrow && <p className="text-xs font-medium text-muted">{eyebrow}</p>}
            <h1 className="truncate text-lg font-semibold leading-tight">{title}</h1>
          </div>
          {right}
        </div>
      </header>

      <main className={cx('mx-auto w-full flex-1 px-4 pb-8 pt-5', width)}>{children}</main>

      {footer && (
        <footer className="sticky bottom-0 z-20 border-t border-line bg-canvas/95 pb-[max(env(safe-area-inset-bottom),12px)] pt-3 backdrop-blur-sm">
          <div className={cx('mx-auto w-full px-4', width)}>{footer}</div>
        </footer>
      )}
    </div>
  )
}
