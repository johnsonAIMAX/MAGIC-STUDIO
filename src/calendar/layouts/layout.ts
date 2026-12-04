/*
 * Turns a month, an announcement and a format into rectangles and text lines. Pure: the preview and
 * the export draw exactly this, so they can not differ.
 */
import { monthGrid, type GridDay, type YearMonth } from '../dates.ts'
import type { Status } from '../model.ts'
import type { SlotName } from '../themes/theme.ts'
import { formatOf, type FormatId, type Orientation } from './formats.ts'
import { SPECS, type Spec } from './specs.ts'
import { fitText, type FittedText, type Measure } from './text.ts'

export type Rect = { x: number; y: number; w: number; h: number }
type Align = 'start' | 'center'

export type Layout = {
  width: number
  height: number
  /** The area inside the margins. Everything stays within it. */
  safe: Rect
  heading: {
    rect: Rect
    align: Align
    /** Anchor x for both lines; y is the middle of each line. */
    x: number
    year: { text: string; size: number; y: number }
    month: { text: string; size: number; y: number }
  }
  weekdays: { rect: Rect; size: number; columns: Rect[] }
  grid: Rect
  cells: (Rect & { date: GridDay })[]
  cell: Spec['cell']
  legend: { rect: Rect; size: number; items: { status: Status; swatch: Rect; labelX: number; width: number }[] }
  announcement: (FittedText & { rect: Rect; textRect: Rect; align: Align }) | null
  /** Areas reserved for artwork. They never touch the other parts. */
  decorations: (Rect & { slot: SlotName })[]
}

/** The outline width of date cells and legend swatches. */
export const lineOf = (cell: Spec['cell']) => Math.max(1.5, cell.day / 18)

/** Arranged date marks smaller than this may wrap to stay visible. */
export const comfortableMark = (cell: Spec['cell']) => cell.day * 1.2

export type LayoutInput = { format: FormatId; orientation: Orientation; month: YearMonth; announcement: string; measure: Measure }

/** Date cells grow no taller than this multiple of their width. */
const MAX_CELL_ASPECT = 1.35

const LEGEND: Status[] = ['open', 'full', 'closed']
const LEGEND_LABEL: Record<Status, string> = { open: '營業', full: '額滿', closed: '公休' }

function gridHeight(spec: Spec, width: number, available: number, rows: number) {
  const cellWidth = (width - 6 * spec.cell.gap) / 7
  return Math.min(available, rows * cellWidth * MAX_CELL_ASPECT + (rows - 1) * spec.cell.gap)
}

function legendAt(spec: Spec, rect: Rect, align: Align, measure: Measure): Layout['legend'] {
  const size = spec.legend.size
  const swatch = size * 0.9
  const between = size * 1.1
  const widths = LEGEND.map((s) => swatch + size * 0.35 + measure(LEGEND_LABEL[s], size))
  const total = widths.reduce((a, b) => a + b, 0) + between * (LEGEND.length - 1)
  let x = align === 'center' ? rect.x + (rect.w - total) / 2 : rect.x
  const items = LEGEND.map((status, i) => {
    const item = {
      status,
      swatch: { x, y: rect.y + (rect.h - swatch) / 2, w: swatch, h: swatch },
      labelX: x + swatch + size * 0.35,
      width: widths[i],
    }
    x += widths[i] + between
    return item
  })
  return { rect, size, items }
}

function headingAt(spec: Spec, rect: Rect, align: Align, month: YearMonth): Layout['heading'] {
  const { year, month: monthSize } = spec.heading
  const yearLine = year * 1.3
  const monthLine = monthSize * 1.2
  const top = rect.y + (rect.h - yearLine - monthLine) / 2
  return {
    rect,
    align,
    x: align === 'center' ? rect.x + rect.w / 2 : rect.x,
    year: { text: `${month.year} 年`, size: year, y: top + yearLine / 2 },
    month: { text: `${month.month} 月`, size: monthSize, y: top + yearLine + monthLine / 2 },
  }
}

function announcementAt(spec: Spec, rect: Rect, text: string, measure: Measure): Layout['announcement'] {
  const { pad, max, min, step, align } = spec.announce
  const textRect = { x: rect.x + pad, y: rect.y + pad, w: rect.w - 2 * pad, h: rect.h - 2 * pad }
  return { ...fitText(text, { width: textRect.w, height: textRect.h, max, min, step, measure }), rect, textRect, align }
}

function gridParts(spec: Spec, weekdayRect: Rect, height: number, month: YearMonth) {
  const { weeks } = monthGrid(month)
  const gap = spec.cell.gap
  const grid = { x: weekdayRect.x, y: weekdayRect.y + weekdayRect.h, w: weekdayRect.w, h: height }
  const w = (grid.w - 6 * gap) / 7
  const h = (grid.h - (weeks.length - 1) * gap) / weeks.length
  const columns = Array.from({ length: 7 }, (_, i) => ({ x: grid.x + i * (w + gap), y: weekdayRect.y, w, h: weekdayRect.h }))
  const cells = weeks.flatMap((week, row) => week.map((date, col) => ({ x: columns[col].x, y: grid.y + row * (h + gap), w, h, date })))
  return { weekdays: { rect: weekdayRect, size: spec.weekdays.size, columns }, grid, cells, cell: spec.cell }
}

export function computeLayout({ format, orientation, month, announcement, measure }: LayoutInput): Layout {
  const spec = SPECS[format][orientation]
  const { width, height } = formatOf(format).sizes[orientation]
  const safe = { x: spec.margin.x, y: spec.margin.y, w: width - 2 * spec.margin.x, h: height - 2 * spec.margin.y }
  const text = announcement.trim()
  const rows = monthGrid(month).weeks.length
  const { slot } = spec.heading

  if (spec.kind === 'side') {
    const side = { x: safe.x, w: spec.sideWidth }
    const column = { x: safe.x + spec.sideWidth + spec.gutter, w: safe.w - spec.sideWidth - spec.gutter }

    const headingRect = { x: side.x, y: safe.y, w: side.w - slot, h: spec.heading.height }
    const legendRect = { x: side.x, y: safe.y + safe.h - spec.legend.height, w: side.w, h: spec.legend.height }
    const announceY = headingRect.y + headingRect.h + spec.gap
    const announceRect = { x: side.x, y: announceY, w: side.w, h: legendRect.y - spec.gap - announceY }

    const gridH = gridHeight(spec, column.w, safe.h - spec.weekdays.height, rows)
    const top = safe.y + (safe.h - spec.weekdays.height - gridH) / 2

    return {
      width,
      height,
      safe,
      heading: headingAt(spec, headingRect, 'start', month),
      ...gridParts(spec, { x: column.x, y: top, w: column.w, h: spec.weekdays.height }, gridH, month),
      legend: legendAt(spec, legendRect, 'start', measure),
      announcement: text ? announcementAt(spec, announceRect, text, measure) : null,
      decorations: [{ slot: 'end', x: side.x + side.w - slot, y: safe.y, w: slot, h: spec.heading.height }],
    }
  }

  // Stacked: share out the height, then centre whatever the capped grid leaves over.
  const announceBlock = text ? spec.announceHeight + spec.gap : 0
  const fixed = spec.heading.height + spec.gap + spec.weekdays.height + spec.gap + spec.legend.height + announceBlock
  const gridH = gridHeight(spec, safe.w, safe.h - fixed, rows)
  let y = safe.y + (safe.h - fixed - gridH) / 2
  const take = (h: number, gap = spec.gap) => {
    const rect = { x: safe.x, y, w: safe.w, h }
    y += h + gap
    return rect
  }

  const band = take(spec.heading.height)
  const above = text && spec.announceAt === 'under-heading' ? take(spec.announceHeight) : null
  const weekdayRect = take(spec.weekdays.height, 0)
  const parts = gridParts(spec, weekdayRect, gridH, month)
  take(gridH)
  const legendRect = take(spec.legend.height)
  const below = text && spec.announceAt === 'below-grid' ? take(spec.announceHeight) : null
  const announceRect = above ?? below

  return {
    width,
    height,
    safe,
    heading: headingAt(spec, { ...band, x: band.x + slot, w: band.w - 2 * slot }, 'center', month),
    ...parts,
    legend: legendAt(spec, legendRect, 'center', measure),
    announcement: announceRect ? announcementAt(spec, announceRect, text, measure) : null,
    decorations: [
      { ...band, slot: 'start', w: slot },
      { ...band, slot: 'end', x: band.x + band.w - slot, w: slot },
    ],
  }
}
