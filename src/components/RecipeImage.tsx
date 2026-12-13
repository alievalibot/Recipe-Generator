import { useState } from 'react'
import { Icon } from './Icon'
import { cx } from './ui'

/** Image with a neutral fallback if the photo fails to load. */
export function RecipeImage({ src, alt, className, fallbackLabel }: { src: string; alt: string; className?: string; fallbackLabel?: string }) {
  const [failed, setFailed] = useState(false)
  if (failed || !src) {
    return (
      <div className={cx('flex flex-col items-center justify-center gap-2 bg-sage-50 text-sage-500', className)} role={alt ? 'img' : undefined} aria-label={alt || undefined}>
        <Icon name="pot" size={28} />
        {fallbackLabel && <span className="text-xs font-medium text-sage-700">{fallbackLabel}</span>}
      </div>
    )
  }
  return <img src={src} alt={alt} loading="lazy" decoding="async" onError={() => setFailed(true)} className={className} />
}
