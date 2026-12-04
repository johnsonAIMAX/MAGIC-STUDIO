/*
 * One layout definition per format and orientation, in export pixels. All are built from the same
 * parts (heading, weekday row, date grid, legend, announcement, decoration slots) by layout.ts.
 */
import type { FormatId, Orientation } from './formats.ts'

type Common = {
  margin: { x: number; y: number }
  /** Vertical space between blocks. */
  gap: number
  heading: { height: number; year: number; month: number; /** width of a decoration slot */ slot: number }
  weekdays: { height: number; size: number }
  cell: { gap: number; day: number; status: number; radius: number }
  legend: { height: number; size: number }
  announce: { pad: number; max: number; min: number; step: number; align: 'start' | 'center' }
}

export type Spec = Common &
  (
    | { kind: 'stack'; announceAt: 'under-heading' | 'below-grid'; announceHeight: number }
    | { kind: 'side'; sideWidth: number; gutter: number }
  )

const IG_PORTRAIT: Spec = {
  kind: 'stack',
  announceAt: 'below-grid',
  announceHeight: 240,
  margin: { x: 60, y: 60 },
  gap: 24,
  heading: { height: 170, year: 36, month: 90, slot: 200 },
  weekdays: { height: 56, size: 28 },
  cell: { gap: 8, day: 38, status: 26, radius: 14 },
  legend: { height: 48, size: 26 },
  announce: { pad: 28, max: 38, min: 28, step: 1, align: 'center' },
}

export const SPECS: Record<FormatId, Record<Orientation, Spec>> = {
  'ig-feed': {
    portrait: IG_PORTRAIT,
    landscape: {
      kind: 'side',
      sideWidth: 310,
      gutter: 28,
      margin: { x: 40, y: 40 },
      gap: 20,
      heading: { height: 180, year: 32, month: 76, slot: 92 },
      weekdays: { height: 52, size: 26 },
      cell: { gap: 6, day: 32, status: 24, radius: 12 },
      legend: { height: 44, size: 24 },
      announce: { pad: 22, max: 34, min: 28, step: 1, align: 'start' },
    },
  },
  /* Same size as Instagram portrait, but the announcement leads. */
  facebook: {
    portrait: {
      kind: 'stack',
      announceAt: 'under-heading',
      announceHeight: 230,
      margin: { x: 56, y: 56 },
      gap: 24,
      heading: { height: 160, year: 32, month: 86, slot: 190 },
      weekdays: { height: 56, size: 28 },
      cell: { gap: 8, day: 38, status: 26, radius: 14 },
      legend: { height: 48, size: 26 },
      announce: { pad: 28, max: 40, min: 28, step: 1, align: 'start' },
    },
    landscape: {
      kind: 'side',
      sideWidth: 380,
      gutter: 36,
      margin: { x: 56, y: 56 },
      gap: 24,
      heading: { height: 220, year: 40, month: 96, slot: 104 },
      weekdays: { height: 60, size: 30 },
      cell: { gap: 8, day: 42, status: 28, radius: 14 },
      legend: { height: 52, size: 28 },
      announce: { pad: 26, max: 40, min: 30, step: 1, align: 'start' },
    },
  },
  line: {
    portrait: {
      kind: 'stack',
      announceAt: 'below-grid',
      announceHeight: 230,
      margin: { x: 56, y: 56 },
      gap: 24,
      heading: { height: 170, year: 36, month: 90, slot: 190 },
      weekdays: { height: 56, size: 28 },
      cell: { gap: 8, day: 36, status: 26, radius: 14 },
      legend: { height: 48, size: 26 },
      announce: { pad: 28, max: 38, min: 28, step: 1, align: 'center' },
    },
    landscape: {
      kind: 'side',
      sideWidth: 330,
      gutter: 24,
      margin: { x: 36, y: 36 },
      gap: 16,
      heading: { height: 150, year: 28, month: 72, slot: 122 },
      weekdays: { height: 46, size: 24 },
      cell: { gap: 6, day: 32, status: 24, radius: 10 },
      legend: { height: 40, size: 26 },
      announce: { pad: 20, max: 34, min: 28, step: 1, align: 'start' },
    },
  },
  /* Stories: the top and bottom 310px are covered by the app's own controls. */
  'ig-story': {
    portrait: {
      kind: 'stack',
      announceAt: 'below-grid',
      announceHeight: 260,
      margin: { x: 60, y: 310 },
      gap: 28,
      heading: { height: 190, year: 40, month: 104, slot: 200 },
      weekdays: { height: 58, size: 30 },
      cell: { gap: 8, day: 40, status: 26, radius: 14 },
      legend: { height: 50, size: 28 },
      announce: { pad: 30, max: 42, min: 30, step: 1, align: 'center' },
    },
    landscape: {
      kind: 'side',
      sideWidth: 500,
      gutter: 50,
      margin: { x: 70, y: 70 },
      gap: 30,
      heading: { height: 260, year: 52, month: 124, slot: 144 },
      weekdays: { height: 66, size: 34 },
      cell: { gap: 10, day: 50, status: 34, radius: 16 },
      legend: { height: 60, size: 34 },
      announce: { pad: 36, max: 52, min: 36, step: 1, align: 'start' },
    },
  },
  /* 300 dpi; margins are 12mm. */
  a4: {
    portrait: {
      kind: 'stack',
      announceAt: 'below-grid',
      announceHeight: 560,
      margin: { x: 142, y: 142 },
      gap: 60,
      heading: { height: 480, year: 100, month: 260, slot: 480 },
      weekdays: { height: 140, size: 68 },
      cell: { gap: 20, day: 96, status: 64, radius: 32 },
      legend: { height: 120, size: 60 },
      announce: { pad: 70, max: 80, min: 48, step: 2, align: 'center' },
    },
    landscape: {
      kind: 'side',
      sideWidth: 940,
      gutter: 90,
      margin: { x: 142, y: 142 },
      gap: 70,
      heading: { height: 520, year: 100, month: 230, slot: 280 },
      weekdays: { height: 140, size: 68 },
      cell: { gap: 20, day: 100, status: 66, radius: 32 },
      legend: { height: 130, size: 64 },
      announce: { pad: 60, max: 76, min: 48, step: 2, align: 'start' },
    },
  },
}
