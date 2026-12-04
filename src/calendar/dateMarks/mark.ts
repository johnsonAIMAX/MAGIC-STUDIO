/*
 * One decorative mark in a date cell, and how several marks in one cell are arranged. Decoration
 * only: nothing here says whether the business is open (see ../model.ts for that).
 *
 * Geometry is relative to the date cell, because cells differ in size and shape between layouts:
 * - position is the mark's centre, as fractions of the cell's width and height (0.5, 0.5 = middle);
 * - size is in units of the cell's SHORTER side, so artwork is never stretched by the cell's shape.
 *
 * The check functions validate and return a fresh copy with a fixed key order, so that snapshots
 * never share objects with the caller and equal values compare equal.
 */
import { isAssetId, type AssetId } from './assets.ts'

export type MarkColor = {
  /** Colour applied to the artwork, "#rrggbb"; null = the artwork's own colours. */
  tint: string | null
  /** Colour of the custom text, "#rrggbb"; null = the theme's text colour. */
  text: string | null
}

export type DateMark = {
  id: string
  /** Artwork, or null for a text-only mark. */
  asset: AssetId | null
  /** Custom label; '' = none. Never shortened automatically. */
  label: string
  color: MarkColor
  size: { width: number; height: number }
  position: { x: number; y: number }
  /** Degrees clockwise, in (-180, 180]. */
  rotation: number
  /** 0 (invisible) … 1 (solid). */
  opacity: number
  /** Higher layers are drawn over lower ones. */
  layer: number
  visible: boolean
  /**
   * Set on a date's own copy of a shared rule's mark: where it came from. Such copies are that date's
   * adjustment of the rule and are what restoring the rule removes. Marks the user added have none.
   */
  source?: MarkSource
}

export type MarkSource = { rule: string; mark: string }

export const MAX_MARK_SIZE = 2
export const MAX_LAYER = 999

export type Corner = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'
const CORNERS: Corner[] = ['top-left', 'top-right', 'bottom-left', 'bottom-right']

export type Arrangement =
  /** Each mark sits at its own position; layers decide what covers what. */
  | { mode: 'overlay' }
  /** Marks share the cell in a row or column, in layer order. Their own positions are kept but unused. */
  | { mode: 'side-by-side'; direction: 'row' | 'column'; gap: number }
  /** One mark leads at its own size; the others shrink into a corner. */
  | {
      mode: 'primary-secondary'
      /** null, or a mark that is not on the date = the topmost mark leads. */
      primaryMarkId: string | null
      /** Size of the other marks relative to their own, 0.1 … 1. */
      secondaryScale: number
      corner: Corner
      gap: number
    }

export type ArrangementMode = Arrangement['mode']
export const ARRANGEMENT_MODES: ArrangementMode[] = ['overlay', 'side-by-side', 'primary-secondary']
export const DEFAULT_ARRANGEMENT: Arrangement = { mode: 'overlay' }
export const MAX_GAP = 0.5
export const MIN_SECONDARY_SCALE = 0.1

/** A sensible starting point for each mode. */
export function arrangementOf(mode: ArrangementMode): Arrangement {
  if (mode === 'side-by-side') return { mode, direction: 'row', gap: 0.05 }
  if (mode === 'primary-secondary') return { mode, primaryMarkId: null, secondaryScale: 0.5, corner: 'bottom-right', gap: 0.05 }
  return checkArrangement({ mode })
}

export function fail(message: string): never {
  throw new RangeError(message)
}

export function checkId(value: unknown, name: string): string {
  if (typeof value !== 'string' || !/^\S{1,128}$/.test(value)) fail(`${name} must be 1–128 characters without spaces, got ${String(value)}`)
  return value
}

function checkNumber(value: unknown, min: number, max: number, name: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) fail(`${name} must be a number from ${min} to ${max}, got ${String(value)}`)
  return value
}

function checkRecord(value: unknown, name: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) fail(`${name} must be an object`)
  return value as Record<string, unknown>
}

function checkColor(value: unknown, name: string): string | null {
  if (value === null) return null
  if (typeof value !== 'string' || !/^#[0-9a-f]{6}$/i.test(value)) fail(`${name} must be "#rrggbb" or null, got ${String(value)}`)
  return value.toLowerCase()
}

export function checkMark(input: DateMark): DateMark {
  const m = checkRecord(input, 'mark')
  const color = checkRecord(m.color, 'color')
  const size = checkRecord(m.size, 'size')
  const position = checkRecord(m.position, 'position')

  if (m.asset !== null && !isAssetId(m.asset)) fail(`asset must be "builtin:…", "user:…" or null, got ${String(m.asset)}`)
  if (typeof m.label !== 'string') fail('label must be text')
  const label = m.label.replace(/\r\n?/g, '\n')
  if (m.asset === null && !label.trim()) fail('a mark needs artwork or a label')

  const rotation = checkNumber(m.rotation, -360, 360, 'rotation')
  const layer = checkNumber(m.layer, -MAX_LAYER, MAX_LAYER, 'layer')
  if (!Number.isInteger(layer)) fail(`layer must be a whole number, got ${layer}`)
  if (typeof m.visible !== 'boolean') fail('visible must be true or false')

  const width = checkNumber(size.width, 0, MAX_MARK_SIZE, 'width')
  const height = checkNumber(size.height, 0, MAX_MARK_SIZE, 'height')
  if (width === 0 || height === 0) fail('width and height must be above 0')

  const checked: DateMark = {
    id: checkId(m.id, 'mark id'),
    asset: m.asset,
    label,
    color: { tint: checkColor(color.tint, 'tint'), text: checkColor(color.text, 'text colour') },
    size: { width, height },
    position: { x: checkNumber(position.x, 0, 1, 'x'), y: checkNumber(position.y, 0, 1, 'y') },
    // One way to write each angle; adding 0 turns -0 into 0.
    rotation: (rotation > 180 ? rotation - 360 : rotation <= -180 ? rotation + 360 : rotation) + 0,
    opacity: checkNumber(m.opacity, 0, 1, 'opacity'),
    layer: layer + 0,
    visible: m.visible,
  }
  if (m.source === undefined) return checked
  const source = checkRecord(m.source, 'source')
  return { ...checked, source: { rule: checkId(source.rule, 'source rule id'), mark: checkId(source.mark, 'source mark id') } }
}

/** A centred, solid, visible mark; give at least artwork or a label. */
export function createMark(id: string, changes: Partial<Omit<DateMark, 'id'>>): DateMark {
  return checkMark({
    asset: null,
    label: '',
    color: { tint: null, text: null },
    size: { width: 0.6, height: 0.6 },
    position: { x: 0.5, y: 0.5 },
    rotation: 0,
    opacity: 1,
    layer: 0,
    visible: true,
    ...changes,
    id,
  })
}

export function checkArrangement(input: Arrangement): Arrangement {
  const a = checkRecord(input, 'arrangement')
  switch (a.mode) {
    case 'overlay':
      return { mode: 'overlay' }
    case 'side-by-side':
      if (a.direction !== 'row' && a.direction !== 'column') fail(`direction must be "row" or "column", got ${String(a.direction)}`)
      return { mode: 'side-by-side', direction: a.direction, gap: checkNumber(a.gap, 0, MAX_GAP, 'gap') }
    case 'primary-secondary':
      if (!CORNERS.includes(a.corner as Corner)) fail(`unknown corner ${String(a.corner)}`)
      return {
        mode: 'primary-secondary',
        primaryMarkId: a.primaryMarkId === null ? null : checkId(a.primaryMarkId, 'primary mark id'),
        secondaryScale: checkNumber(a.secondaryScale, MIN_SECONDARY_SCALE, 1, 'secondary scale'),
        corner: a.corner as Corner,
        gap: checkNumber(a.gap, 0, MAX_GAP, 'gap'),
      }
    default:
      return fail(`unknown arrangement mode ${String(a.mode)}`)
  }
}
