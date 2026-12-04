/*
 * Whether mark text can be read where it is drawn (WCAG contrast). Nothing here changes a colour:
 * the user's choice is kept and, where it is hard to read, said so.
 */
import type { Status } from '../model.ts'
import type { PosterTheme } from '../themes/theme.ts'

/** WCAG's minimum for small text; mark text is always small. */
export const MIN_CONTRAST = 4.5

type Rgb = [number, number, number]

const rgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb
export const toHex = (c: readonly number[]) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`

/** `share` of the first colour over the rest of the second. */
export const mix = (top: string, share: number, under: string) => {
  const below = rgb(under)
  return toHex(rgb(top).map((v, i) => v * share + below[i] * (1 - share)))
}

function luminance(hex: string) {
  const [r, g, b] = rgb(hex).map((v) => {
    const c = v / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contrast(a: string, b: string) {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (high + 0.05) / (low + 0.05)
}

/** The worst contrast of text at this opacity against any of the colours behind it. */
export const worstContrast = (color: string, opacity: number, backgrounds: readonly string[]) =>
  Math.min(...backgrounds.map((under) => contrast(mix(color, opacity, under), under)))

export const posterBackgrounds = (theme: PosterTheme, status: Status): string[] =>
  status === 'closed' ? [theme.closed.fill, theme.closed.stripe] : [status === 'full' ? theme.full.fill : theme.cell.fill]

export type AppTheme = 'light' | 'dark'

/* The month grid's cell colours, from styles/tokens.css and CalendarPage.css; a test keeps them equal. */
const grid = (text: string, surface: string, sunken: string, soft: string) => ({
  text,
  backgrounds: {
    open: [surface],
    full: [mix(soft, 0.34, surface)],
    closed: [sunken, mix(text, 0.09, sunken)],
  } satisfies Record<Status, string[]>,
})

export const GRID_COLORS = {
  light: grid('#55434d', '#fbf6f6', '#efe2e3', '#c58f98'),
  dark: grid('#f0dde0', '#3b3038', '#2a2228', '#a97883'),
}

const PLATES = ['#ffffff', '#2a2228']

/** A backing for custom-coloured text on screen, where the grid behind it would swallow it. */
export function gridPlate(color: string, theme: AppTheme, status: Status): string | null {
  if (worstContrast(color, 1, GRID_COLORS[theme].backgrounds[status]) >= MIN_CONTRAST) return null
  return PLATES.reduce((best, plate) => (contrast(color, plate) > contrast(color, best) ? plate : best))
}

export type TextWarning = { where: 'poster' | AppTheme; ratio: number }

/**
 * Where text of this colour and opacity falls short, for the statuses its dates can have. A null
 * colour is the default one, which differs between the poster theme and the app themes.
 */
export function textWarnings(color: string | null, opacity: number, theme: PosterTheme, statuses: readonly Status[]): TextWarning[] {
  const places: [TextWarning['where'], string, (s: Status) => string[]][] = [
    ['poster', color ?? theme.text, (s) => posterBackgrounds(theme, s)],
    ['light', color ?? GRID_COLORS.light.text, (s) => GRID_COLORS.light.backgrounds[s]],
    ['dark', color ?? GRID_COLORS.dark.text, (s) => GRID_COLORS.dark.backgrounds[s]],
  ]
  return places.flatMap(([where, ink, behind]) => {
    const ratio = worstContrast(ink, opacity, statuses.flatMap(behind))
    return ratio < MIN_CONTRAST ? [{ where, ratio }] : []
  })
}
