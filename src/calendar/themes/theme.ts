/*
 * The poster themes. A poster looks the same whether the app is in light or dark mode, so these are
 * literal values written into the SVG, not app theme tokens.
 */
import { isFrameArt, isSlotArt, type FrameArtId, type SlotArtId } from '../artwork/registry.ts'
import type { Role } from '../artwork/shapes.ts'

export type ThemeId = 'botanical' | 'cute' | 'scenery' | 'minimal'
/** Decoration areas a layout can offer. Side layouts offer only `end`. */
export type SlotName = 'start' | 'end'

export type PosterTheme = {
  id: ThemeId
  name: string
  font: string
  background: string
  text: string
  /** Year and weekday headings, on the background. */
  secondary: string
  cell: { fill: string; stroke: string }
  full: { fill: string; stroke: string }
  closed: { fill: string; stripe: string; stroke: string }
  panel: { fill: string; stroke: string }
  /** Colours for the artwork's roles. */
  art: Record<Role, string>
  artwork: Record<SlotName, SlotArtId> & { frame: FrameArtId }
}

/** A month's own artwork choices; anything unset comes from its theme. No control writes these yet. */
export type ArtworkChoice = Partial<Record<SlotName, string> & { frame: string }>

export type Design = { theme: ThemeId; artwork: ArtworkChoice }

const FONT = 'system-ui, -apple-system, "Segoe UI", "PingFang TC", "Noto Sans TC", "Microsoft JhengHei", sans-serif'

export const THEMES: PosterTheme[] = [
  {
    id: 'botanical',
    name: '花草植物',
    font: FONT,
    background: '#f5ecec',
    text: '#55434d',
    secondary: '#7a5b69',
    cell: { fill: '#fbf6f6', stroke: '#e5d3d5' },
    full: { fill: '#e8d5d5', stroke: '#80616f' },
    closed: { fill: '#efe2e3', stripe: '#dfcbce', stroke: '#a97883' },
    panel: { fill: '#ffffff', stroke: '#e5d3d5' },
    art: { primary: '#c58f98', secondary: '#80616f', accent: '#9aa68f', soft: '#e8d5d5', ink: '#6f7a66' },
    artwork: { start: 'leaf-sprig', end: 'rose-bloom', frame: 'corner-leaves' },
  },
  {
    id: 'cute',
    name: '可愛插畫',
    font: FONT,
    background: '#fdf1ea',
    text: '#59403f',
    secondary: '#85574f',
    cell: { fill: '#fffaf7', stroke: '#f1d8ce' },
    full: { fill: '#fbd9cf', stroke: '#a85f58' },
    closed: { fill: '#f5e9df', stripe: '#ead6c6', stroke: '#b98a72' },
    panel: { fill: '#ffffff', stroke: '#f1d8ce' },
    art: { primary: '#e8928c', secondary: '#c98d6b', accent: '#7fbfae', soft: '#f9dfb4', ink: '#59403f' },
    artwork: { start: 'teacup', end: 'cupcake', frame: 'confetti' },
  },
  {
    id: 'scenery',
    name: '風景',
    font: FONT,
    background: '#eaf0f0',
    text: '#34454c',
    secondary: '#4a626a',
    cell: { fill: '#f8fbfa', stroke: '#cfdcda' },
    full: { fill: '#cfe0dc', stroke: '#44686c' },
    closed: { fill: '#e1e6e4', stripe: '#cdd5d3', stroke: '#7e9491' },
    panel: { fill: '#ffffff', stroke: '#cfdcda' },
    art: { primary: '#8fab9d', secondary: '#668589', accent: '#e3b576', soft: '#ffffff', ink: '#4f6b5e' },
    artwork: { start: 'sun-cloud', end: 'mountains', frame: 'hills' },
  },
  {
    id: 'minimal',
    name: '簡約優雅',
    font: FONT,
    background: '#faf8f5',
    text: '#3b3335',
    secondary: '#6b5d61',
    cell: { fill: '#ffffff', stroke: '#e6dedb' },
    full: { fill: '#eae0dd', stroke: '#5f4d53' },
    closed: { fill: '#f1eeec', stripe: '#ded8d5', stroke: '#9a8b8e' },
    panel: { fill: '#ffffff', stroke: '#e6dedb' },
    art: { primary: '#a97883', secondary: '#80616f', accent: '#c9a8af', soft: '#eadadb', ink: '#6b5d61' },
    artwork: { start: 'diamonds', end: 'arches', frame: 'rules' },
  },
]

export const DEFAULT_THEME: ThemeId = 'botanical'

export const themeOf = (id: ThemeId) => THEMES.find((t) => t.id === id) ?? THEMES[0]

/** The artwork a month shows: its own choice where it names known art, otherwise the theme's. */
export function artworkOf(design: Design) {
  const base = themeOf(design.theme).artwork
  const { start, end, frame } = design.artwork
  return {
    start: isSlotArt(start) ? start : base.start,
    end: isSlotArt(end) ? end : base.end,
    frame: isFrameArt(frame) ? frame : base.frame,
  }
}
