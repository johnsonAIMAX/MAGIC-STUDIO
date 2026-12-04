/*
 * Where date marks are drawn. Pure: the month grid, the poster preview and both exports use this.
 *
 * A date cell is divided first: the date number sits at the top left and the status at the bottom,
 * and marks get what is left, the "free area". Marks are placed and sized relative to that area and
 * clipped to it, so no mark can cover the number or the status. Artwork keeps its own proportions
 * inside a mark's box; it is never stretched.
 */
import type { Measure } from '../layouts/text.ts'
import type { Rect } from '../layouts/layout.ts'
import type { Arrangement, DateMark } from '../dateMarks/mark.ts'

export type CellText = { day: number; status: number }

export type CellParts = { number: Rect; status: Rect | null; area: Rect }

export function cellParts(cell: Rect, text: CellText, hasStatus: boolean): CellParts {
  const pad = text.day * 0.12
  const number = { x: cell.x + pad, y: cell.y + pad, w: text.day * 1.4, h: text.day * 1.15 }
  const statusHeight = text.status * 1.25
  const status = hasStatus ? { x: cell.x + pad, y: cell.y + cell.h - pad - statusHeight, w: cell.w - 2 * pad, h: statusHeight } : null
  const floor = status ? status.y : cell.y + cell.h - pad
  const right = cell.x + cell.w - pad
  // Either the band under the number or the column beside it, whichever gives marks more room.
  const under = { x: cell.x + pad, y: number.y + number.h, w: cell.w - 2 * pad, h: floor - (number.y + number.h) }
  const beside = { x: number.x + number.w, y: cell.y + pad, w: right - (number.x + number.w), h: floor - (cell.y + pad) }
  const room = (r: Rect) => Math.min(r.w, r.h)
  const area = room(beside) > room(under) ? beside : under
  return { number, status, area: { ...area, w: Math.max(0, area.w), h: Math.max(0, area.h) } }
}

/** The largest centred rectangle of the given width ÷ height inside a box. */
export function contain(box: Rect, aspect: number): Rect {
  const w = Math.min(box.w, box.h * aspect)
  const h = w / aspect
  return { x: box.x + (box.w - w) / 2, y: box.y + (box.h - h) / 2, w, h }
}

export type MarkInput = {
  mark: DateMark
  /** Width ÷ height of artwork that can be drawn; null = none (text only, or the asset is missing). */
  aspect: number | null
}

export type PlacedBox = {
  mark: DateMark
  /** The mark's box before rotation; it turns about this box's centre. */
  box: Rect
  art: Rect | null
  text: { x: number; y: number; width: number; size: number; lineHeight: number; lines: string[] } | null
}

/** The part of a box that artwork takes when a label shares it. */
const ART_SHARE = 0.66
const LINE = 1.15

function finish({ mark, aspect }: MarkInput, box: Rect, measure: Measure): PlacedBox {
  const lines = mark.label ? mark.label.split('\n') : []
  const artBox = aspect === null ? null : lines.length ? { ...box, h: box.h * ART_SHARE } : box
  let text: PlacedBox['text'] = null
  if (lines.length) {
    const room = artBox ? { ...box, y: box.y + artBox.h, h: box.h - artBox.h } : box
    const widest = Math.max(...lines.map((l) => measure(l, 100) / 100), 0.01)
    // Shrunk to fit, never cut.
    const size = Math.min(room.h / (lines.length * LINE), room.w / widest)
    const lineHeight = size * LINE
    text = { x: room.x + room.w / 2, y: room.y + (room.h - lines.length * lineHeight) / 2 + lineHeight / 2, width: widest * size, size, lineHeight, lines }
  }
  return { mark, box, art: artBox && contain(artBox, aspect!), text }
}

const around = (cx: number, cy: number, w: number, h: number): Rect => ({ x: cx - w / 2, y: cy - h / 2, w, h })

/** A mark at its own position and size. */
function own(area: Rect, { mark }: MarkInput): Rect {
  const side = Math.min(area.w, area.h)
  return around(area.x + mark.position.x * area.w, area.y + mark.position.y * area.h, mark.size.width * side, mark.size.height * side)
}

/** How much room a box needs once turned. */
function turned(w: number, h: number, degrees: number) {
  const a = (degrees * Math.PI) / 180
  const cos = Math.abs(Math.cos(a))
  const sin = Math.abs(Math.sin(a))
  return { w: w * cos + h * sin, h: w * sin + h * cos }
}

/** A wrapped arrangement is only worth it if its slots are clearly larger. */
const WORTH_WRAPPING = 1.15

/** `count` equal slots in `lines` rows (or columns), filled in reading order, the last line centred. */
function slots(area: Rect, count: number, lines: number, row: boolean, spacing: number): Rect[] {
  const per = Math.ceil(count / lines)
  const length = row ? area.w : area.h
  const breadth = row ? area.h : area.w
  const gap = (space: number, n: number) => (n > 1 ? Math.min(spacing, space / (2 * (n - 1))) : 0)
  const along = gap(length, per)
  const across = gap(breadth, lines)
  const each = (length - along * (per - 1)) / per
  const thick = (breadth - across * (lines - 1)) / lines
  return Array.from({ length: count }, (_, i) => {
    const line = Math.floor(i / per)
    const inLine = Math.min(per, count - line * per)
    const a = (i % per) * (each + along) + ((per - inLine) * (each + along)) / 2
    const b = line * (thick + across)
    return row ? { x: area.x + a, y: area.y + b, w: each, h: thick } : { x: area.x + b, y: area.y + a, w: thick, h: each }
  })
}

const smallestSide = (rects: Rect[]) => Math.min(...rects.map((r) => Math.min(r.w, r.h)))

/**
 * One row or column. Where that would leave each mark smaller than is comfortable to see, the marks
 * wrap onto further rows or columns instead, if that really makes them larger.
 */
function sideBySide(area: Rect, items: MarkInput[], arrangement: Extract<Arrangement, { mode: 'side-by-side' }>, comfortable: number): Rect[] {
  const row = arrangement.direction === 'row'
  const spacing = arrangement.gap * Math.min(area.w, area.h)
  let chosen = slots(area, items.length, 1, row, spacing)
  if (smallestSide(chosen) < comfortable) {
    for (let lines = 2; lines <= items.length; lines++) {
      const wrapped = slots(area, items.length, lines, row, spacing)
      if (smallestSide(wrapped) > smallestSide(chosen) * WORTH_WRAPPING) chosen = wrapped
    }
  }
  return items.map(({ mark }, i) => {
    const slot = chosen[i]
    const side = Math.min(slot.w, slot.h)
    const w = mark.size.width * side
    const h = mark.size.height * side
    const need = turned(w, h, mark.rotation)
    const fit = Math.min(1, slot.w / need.w, slot.h / need.h)
    return around(slot.x + slot.w / 2, slot.y + slot.h / 2, w * fit, h * fit)
  })
}

/**
 * The secondary marks, in a row starting from the chosen corner. If a row would shrink them below a
 * comfortable size, they continue in further rows.
 */
function corner(area: Rect, items: MarkInput[], a: Extract<Arrangement, { mode: 'primary-secondary' }>, comfortable: number): Rect[] {
  if (items.length === 0) return []
  const side = Math.min(area.w, area.h)
  const gap = a.gap * side
  const sizes = items.map(({ mark }) => {
    const w = mark.size.width * side * a.secondaryScale
    const h = mark.size.height * side * a.secondaryScale
    return { w, h, need: turned(w, h, mark.rotation) }
  })
  const inRows = (count: number) => {
    const per = Math.ceil(sizes.length / count)
    const rows = Array.from({ length: Math.ceil(sizes.length / per) }, (_, i) => sizes.slice(i * per, (i + 1) * per))
    const widths = rows.map((r) => (area.w - gap * (r.length + 1)) / r.reduce((n, s) => n + s.need.w, 0))
    const height = (area.h - gap * (rows.length + 1)) / rows.reduce((n, r) => n + Math.max(...r.map((s) => s.need.h)), 0)
    return { rows, fit: Math.max(0, Math.min(1, height, ...widths)) }
  }
  const smallest = (fit: number) => Math.min(...sizes.map((s) => Math.max(s.w, s.h))) * fit
  let chosen = inRows(1)
  if (smallest(chosen.fit) < comfortable) {
    for (let count = 2; count <= sizes.length; count++) {
      const next = inRows(count)
      if (next.fit > chosen.fit * WORTH_WRAPPING) chosen = next
    }
  }
  const fromRight = a.corner.endsWith('right')
  const fromBottom = a.corner.startsWith('bottom')
  let y = fromBottom ? area.y + area.h - gap : area.y + gap
  return chosen.rows.flatMap((row) => {
    const tall = Math.max(...row.map((s) => s.need.h)) * chosen.fit
    const middle = fromBottom ? y - tall / 2 : y + tall / 2
    y += (fromBottom ? -1 : 1) * (tall + gap)
    let x = fromRight ? area.x + area.w - gap : area.x + gap
    return row.map((s) => {
      const wide = s.need.w * chosen.fit
      const centre = fromRight ? x - wide / 2 : x + wide / 2
      x += (fromRight ? -1 : 1) * (wide + gap)
      return around(centre, middle, s.w * chosen.fit, s.h * chosen.fit)
    })
  })
}

/**
 * Places the visible marks of one date. `items` come bottom layer first, as decorationOn gives them;
 * the result is in drawing order. In the primary-and-secondary arrangement the others are drawn over
 * the leading mark, so that they stay visible. Every mark given is placed, however crowded.
 * `comfortable` is the size below which arranged marks may wrap to stay visible; 0 = never wrap.
 */
export function placeMarks(area: Rect, items: MarkInput[], arrangement: Arrangement, primaryId: string | null, measure: Measure, comfortable = 0): PlacedBox[] {
  if (area.w <= 0 || area.h <= 0 || items.length === 0) return []
  if (arrangement.mode === 'side-by-side') {
    return sideBySide(area, items, arrangement, comfortable).map((box, i) => finish(items[i], box, measure))
  }
  if (arrangement.mode === 'primary-secondary') {
    const lead = items.find((i) => i.mark.id === primaryId) ?? items.at(-1)!
    const others = items.filter((i) => i !== lead)
    const boxes = corner(area, others, arrangement, comfortable)
    return [finish(lead, own(area, lead), measure), ...others.map((item, i) => finish(item, boxes[i], measure))]
  }
  return items.map((item) => finish(item, own(area, item), measure))
}
