import type { CSSProperties } from 'react'
import './BrandLogo.css'

/*
 * The MAGIC STUDIO mark: a four-point inspiration starburst.
 * - The vertical axis is longer than the horizontal one, like a glint of light,
 *   so it reads as a flash of insight rather than a symmetric sparkle.
 * - A small aperture at the centre is the "moment" of illumination.
 * - An offset rose dot marks the spark landing — the idea becoming a work.
 */
export const STAR_PATH =
  'M32 4C33.2 21.5 36.4 29.6 54 32C36.4 34.4 33.2 42.5 32 60C30.8 42.5 27.6 34.4 10 32C27.6 29.6 30.8 21.5 32 4Z'
const APERTURE_PATH = 'M29.2 32a2.8 2.8 0 1 0 5.6 0a2.8 2.8 0 1 0 -5.6 0Z'

type BrandMarkProps = {
  /** Rendered width and height in px. */
  size?: number
  /** Accessible name. Omit when the mark sits next to visible brand text. */
  title?: string
  className?: string
}

export function BrandMark({ size = 48, title, className }: BrandMarkProps) {
  // Below 24px the aperture becomes sub-pixel noise, so the mark drops to its solid silhouette.
  const showAperture = size >= 24

  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
      focusable="false"
    >
      <path
        d={showAperture ? STAR_PATH + APERTURE_PATH : STAR_PATH}
        fillRule="evenodd"
        fill="var(--color-logo-mark)"
      />
      <circle cx="47" cy="17" r={showAperture ? 2.6 : 3.4} fill="var(--color-logo-spark)" />
    </svg>
  )
}

type BrandLogoProps = {
  markSize?: number
  showSlogan?: boolean
  style?: CSSProperties
}

/** Full stacked lockup: mark, wordmark, slogan. */
export function BrandLogo({ markSize = 88, showSlogan = true, style }: BrandLogoProps) {
  return (
    <div className="brand-logo" style={style} role="img" aria-label="MAGIC STUDIO — 讓每一個魔法，都成為作品。">
      <BrandMark size={markSize} />
      <span className="t-wordmark brand-logo__wordmark">MAGIC STUDIO</span>
      {showSlogan && (
        <>
          <span className="brand-logo__rule" />
          <span className="t-slogan">讓每一個魔法，都成為作品。</span>
        </>
      )}
    </div>
  )
}
