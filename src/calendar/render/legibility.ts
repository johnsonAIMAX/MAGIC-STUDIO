/*
 * Whether a date's marks can be read as placed. Pure. It only reports; nothing is moved or resized,
 * so the arrangement, positions and sizes stay as the user chose them.
 */
import type { Layout, Rect } from '../layouts/layout.ts'
import { comfortableMark } from '../layouts/layout.ts'
import type { Measure } from '../layouts/text.ts'
import { decorationFor, statusOf, type CalendarDoc } from '../model.ts'
import { cellParts, type PlacedBox } from './markLayout.ts'
import { drawnMarks, type Pictures } from './pictures.ts'

export type Legibility = {
  /** Words lie under other words, or under artwork drawn above them. */
  covered: boolean
  /** Words reach outside the mark area, where they are cut off. */
  clipped: boolean
  /** Artwork or words are too small to make out comfortably. */
  small: boolean
  /** The same, for words alone. */
  tinyText: boolean
}

/** Shares of a label's own area that may be overlapped before it counts as covered. */
const WORDS_OVER_WORDS = 0.3
const ART_OVER_WORDS = 0.5
/** Smallest comfortable sizes, as shares of the status text size. */
const SMALL_TEXT = 0.5
const SMALL_ART = 0.75

/** The upright rectangle that holds a part of a mark once the mark is turned about its box's centre. */
function shown({ mark, box }: PlacedBox, part: Rect): Rect {
  const a = (mark.rotation * Math.PI) / 180
  const cos = Math.cos(a)
  const sin = Math.sin(a)
  const cx = box.x + box.w / 2
  const cy = box.y + box.h / 2
  const dx = part.x + part.w / 2 - cx
  const dy = part.y + part.h / 2 - cy
  const w = part.w * Math.abs(cos) + part.h * Math.abs(sin)
  const h = part.w * Math.abs(sin) + part.h * Math.abs(cos)
  return { x: cx + dx * cos - dy * sin - w / 2, y: cy + dx * sin + dy * cos - h / 2, w, h }
}

function words(placed: PlacedBox): Rect | null {
  const t = placed.text
  return t && shown(placed, { x: t.x - t.width / 2, y: t.y - t.lineHeight / 2, w: t.width, h: t.lines.length * t.lineHeight })
}

const shared = (a: Rect, b: Rect) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y))

/** `placed` is in drawing order, as placeMarks returns it; `status` is the status text size. */
export function legibility(area: Rect, placed: PlacedBox[], status: number): Legibility {
  // A fully transparent mark is neither read nor in the way.
  const seen = placed.filter((p) => p.mark.opacity > 0)
  const covered = seen.some((lower, i) => {
    const under = words(lower)
    if (!under) return false
    return seen.slice(i + 1).some((upper) => {
      const over = words(upper)
      if (over && shared(under, over) > WORDS_OVER_WORDS * Math.min(under.w * under.h, over.w * over.h)) return true
      return !!upper.art && shared(under, shown(upper, upper.art)) > ART_OVER_WORDS * under.w * under.h
    })
  })
  const clipped = seen.some((p) => {
    const r = words(p)
    if (!r) return false
    const slack = p.text!.size * 0.15
    return r.x < area.x - slack || r.y < area.y - slack || r.x + r.w > area.x + area.w + slack || r.y + r.h > area.y + area.h + slack
  })
  const tinyText = seen.some((p) => !!p.text && p.text.size < status * SMALL_TEXT)
  const small = tinyText || seen.some((p) => !!p.art && Math.max(p.art.w, p.art.h) < status * SMALL_ART)
  return { covered, clipped, small, tinyText }
}

/** One date as the poster of this layout draws it. */
export function dayLegibility(layout: Layout, day: number, doc: CalendarDoc, pictures: Pictures, measure: Measure, keepEmpty = false): Legibility {
  const cell = layout.cells.find((c) => c.date.inMonth && c.date.day === day)!
  const date = { year: cell.date.year, month: cell.date.month, day }
  const { area } = cellParts(cell, layout.cell, statusOf(doc, date) !== 'open')
  const drawn = drawnMarks(area, decorationFor(doc, date), pictures, measure, { keepEmpty, comfortable: comfortableMark(layout.cell) })
  return legibility(area, drawn, layout.cell.status)
}

/** The days of the poster with words that are covered or cut off, and those with very small words. */
export function posterLegibility(layout: Layout, doc: CalendarDoc, pictures: Pictures, measure: Measure): { hidden: number[]; tiny: number[] } {
  const days = layout.cells.filter((c) => c.date.inMonth).map((c) => ({ day: c.date.day, ...dayLegibility(layout, c.date.day, doc, pictures, measure) }))
  return { hidden: days.filter((d) => d.covered || d.clipped).map((d) => d.day), tiny: days.filter((d) => d.tinyText).map((d) => d.day) }
}
