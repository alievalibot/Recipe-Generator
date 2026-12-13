import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Icon, type IconName } from './Icon'

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')
export { cx }

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'

export function Button({
  variant = 'primary',
  icon,
  full,
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; icon?: IconName; full?: boolean }) {
  return (
    <button
      type="button"
      {...rest}
      className={cx(
        'inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-5 text-[15px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50',
        variant === 'primary' && 'bg-sage-600 text-white hover:bg-sage-700 active:bg-sage-700',
        variant === 'secondary' && 'border border-line-strong bg-surface text-ink hover:bg-sage-50',
        variant === 'ghost' && 'min-h-10 px-3 text-sage-700 hover:bg-sage-50',
        variant === 'danger' && 'min-h-9 rounded-lg border border-danger-200 bg-surface px-3 text-[13px] text-danger-700 hover:bg-danger-50',
        full && 'w-full',
        className,
      )}
    >
      {icon && <Icon name={icon} size={18} />}
      {children}
    </button>
  )
}

export type TagTone = 'neutral' | 'sage' | 'danger' | 'warn'

const TONES: Record<TagTone, string> = {
  neutral: 'border-line bg-surface text-ink',
  sage: 'border-sage-200 bg-sage-50 text-sage-700',
  danger: 'border-danger-200 bg-danger-50 text-danger-700',
  warn: 'border-warn-200 bg-warn-50 text-warn-700',
}

export function Tag({
  children,
  tone = 'neutral',
  onRemove,
  removeLabel,
  icon,
}: {
  children: ReactNode
  tone?: TagTone
  onRemove?: () => void
  removeLabel?: string
  icon?: IconName
}) {
  return (
    <span className={cx('inline-flex min-h-9 items-center gap-1.5 rounded-full border pl-3 text-sm font-medium', onRemove ? 'pr-1' : 'pr-3', TONES[tone])}>
      {icon && <Icon name={icon} size={14} />}
      <span className="max-w-[16rem] truncate">{children}</span>
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={removeLabel}
          className="grid size-7 place-items-center rounded-full opacity-70 hover:bg-black/5 hover:opacity-100"
        >
          <Icon name="close" size={14} />
        </button>
      )}
    </span>
  )
}

export function MiniChip({ children, tone = 'neutral' }: { children: ReactNode; tone?: TagTone }) {
  return <span className={cx('inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium', TONES[tone])}>{children}</span>
}

export function Section({ title, hint, children, id }: { title: string; hint?: ReactNode; children: ReactNode; id?: string }) {
  return (
    <section className="space-y-3" aria-labelledby={id}>
      <div>
        <h2 id={id} className="text-[15px] font-semibold text-ink">
          {title}
        </h2>
        {hint && <p className="mt-0.5 text-[13px] text-muted">{hint}</p>}
      </div>
      {children}
    </section>
  )
}

export function Notice({ tone, title, children, icon }: { tone: 'warn' | 'danger' | 'info'; title?: ReactNode; children?: ReactNode; icon?: IconName }) {
  const styles = {
    warn: 'border-warn-200 bg-warn-50 text-warn-700',
    danger: 'border-danger-200 bg-danger-50 text-danger-700',
    info: 'border-line bg-surface text-ink-soft',
  }[tone]
  return (
    <div role={tone === 'info' ? 'note' : 'alert'} className={cx('flex gap-3 rounded-xl border p-3.5 text-[13px] leading-relaxed', styles)}>
      <Icon name={icon ?? (tone === 'info' ? 'info' : 'alert')} size={18} className="mt-0.5 shrink-0" />
      <div className="min-w-0 space-y-1">
        {title && <p className="font-semibold">{title}</p>}
        {children}
      </div>
    </div>
  )
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
  label: string
}) {
  return (
    <div role="radiogroup" aria-label={label} className="grid auto-cols-fr grid-flow-col gap-1 rounded-xl border border-line bg-surface p-1">
      {options.map((o) => {
        const active = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={cx(
              'min-h-10 rounded-lg px-3 text-sm font-medium transition-colors',
              active ? 'bg-sage-600 text-white' : 'text-ink-soft hover:bg-sage-50',
            )}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

export function FieldError({ children, id }: { children: ReactNode; id?: string }) {
  return (
    <p id={id} role="alert" className="text-[13px] font-medium text-danger-600">
      {children}
    </p>
  )
}
