import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { arrangementOf, createMark, DEFAULT_ARRANGEMENT, type Arrangement, type DateMark } from '../../src/calendar/dateMarks/mark.ts'
import { FORMATS, ORIENTATIONS } from '../../src/calendar/layouts/formats.ts'
import { comfortableMark, computeLayout, type Rect } from '../../src/calendar/layouts/layout.ts'
import type { Measure } from '../../src/calendar/layouts/text.ts'
import { cellParts, placeMarks, type PlacedBox } from '../../src/calendar/render/markLayout.ts'

const measure: Measure = (text, size) => [...text].length * size
const GRID = { day: 13, status: 12 }
const COMFORTABLE = 16
/** Inner sizes of day buttons: 320px and 375px phones, ordinary and taller rows. */
const NARROW = [[34, 54], [34, 78], [42, 54], [42, 78]] as const

const many = (n: number, changes: Partial<DateMark> = {}) => Array.from({ length: n }, (_, i) => createMark(`m${i}`, { asset: 'builtin:x', size: { width: 0.9, height: 0.9 }, ...changes }))
const area = (w: number, h: number) => cellParts({ x: 0, y: 0, w, h }, GRID, true).area
const place = (a: Rect, marks: DateMark[], arrangement: Arrangement, comfortable = COMFORTABLE, aspect = 1) =>
  placeMarks(a, marks.map((mark) => ({ mark, aspect })), arrangement, null, measure, comfortable)
/** The room a turned box really takes. */
const extent = ({ box, mark }: PlacedBox): Rect => {
  const r = (mark.rotation * Math.PI) / 180
  const w = box.w * Math.abs(Math.cos(r)) + box.h * Math.abs(Math.sin(r))
  const h = box.w * Math.abs(Math.sin(r)) + box.h * Math.abs(Math.cos(r))
  return { x: box.x + (box.w - w) / 2, y: box.y + (box.h - h) / 2, w, h }
}
const inside = (r: Rect, o: Rect) => r.x >= o.x - 1e-6 && r.y >= o.y - 1e-6 && r.x + r.w <= o.x + o.w + 1e-6 && r.y + r.h <= o.y + o.h + 1e-6
const overlaps = (a: Rect, b: Rect) => a.x < b.x + b.w - 1e-6 && b.x < a.x + a.w - 1e-6 && a.y < b.y + b.h - 1e-6 && b.y < a.y + a.h - 1e-6
const apart = (placed: PlacedBox[], a: Rect) => {
  for (const [i, p] of placed.entries()) {
    assert.ok(inside(extent(p), a), `mark ${i} stays in its area`)
    for (const other of placed.slice(i + 1)) assert.ok(!overlaps(extent(p), extent(other)), 'no overlap')
  }
}
const smallest = (placed: PlacedBox[]) => Math.min(...placed.map((p) => Math.min(p.box.w, p.box.h)))
const side = (direction: 'row' | 'column'): Arrangement => ({ mode: 'side-by-side', direction, gap: 0.05 })

describe('three marks side by side on narrow screens', () => {
  test('all stay, inside the free area, apart and undistorted', () => {
    for (const [w, h] of NARROW) {
      for (const direction of ['row', 'column'] as const) {
        for (const aspect of [0.5, 1, 2.5]) {
          const a = area(w, h)
          const placed = place(a, many(3), side(direction), COMFORTABLE, aspect)
          assert.equal(placed.length, 3)
          apart(placed, a)
          for (const p of placed) assert.ok(Math.abs(p.art!.w / p.art!.h - aspect) < 1e-9)
        }
      }
    }
  })

  test('taller rows and wrapping make them clearly larger', () => {
    for (const w of [34, 42]) {
      const before = smallest(place(area(w, 54), many(3), side('row'), 0))
      const after = smallest(place(area(w, 78), many(3), side('row')))
      assert.ok(after >= before * 1.35, `${w}px: ${before} → ${after}`)
      assert.ok(after >= 12.5, `${w}px: ${after}`)
    }
  })

  test('wrapping reads left to right, then down, with the last row centred', () => {
    const a = area(42, 78)
    const [first, second, third] = place(a, many(3), side('row'))
    assert.equal(first.box.y, second.box.y)
    assert.ok(first.box.x < second.box.x && third.box.y > first.box.y)
    assert.ok(Math.abs(third.box.x + third.box.w / 2 - (a.x + a.w / 2)) < 1e-6)
  })

  test('a roomy cell keeps one row', () => {
    const placed = place({ x: 0, y: 0, w: 120, h: 60 }, many(3), side('row'))
    assert.equal(new Set(placed.map((p) => p.box.y)).size, 1)
  })

  test('turned marks shrink to their slot instead of colliding', () => {
    const a = area(42, 78)
    apart(place(a, many(3, { rotation: 45, size: { width: 2, height: 2 } }), side('row')), a)
  })

  test('a smaller size chosen by the user is respected', () => {
    const [p] = place({ x: 0, y: 0, w: 120, h: 60 }, many(2, { size: { width: 0.3, height: 0.3 } }), side('row'))
    assert.ok(Math.abs(p.box.w - 0.3 * Math.min((120 - 3) / 2, 60)) < 1e-6)
  })
})

describe('very crowded cells', () => {
  test('no mark is dropped, whatever the arrangement', () => {
    for (const n of [4, 6, 12]) {
      for (const arrangement of [DEFAULT_ARRANGEMENT, side('row'), side('column'), arrangementOf('primary-secondary')]) {
        const a = area(34, 78)
        const placed = place(a, many(n), arrangement)
        assert.equal(placed.length, n)
        for (const p of placed) assert.ok(p.box.w > 0 && p.box.h > 0)
        if (arrangement.mode === 'side-by-side') apart(placed, a)
      }
    }
  })

  test('overlay keeps the user’s own position and size', () => {
    const a = area(42, 78)
    const mine = createMark('m', { asset: 'builtin:x', position: { x: 0.25, y: 0.75 }, size: { width: 0.5, height: 0.5 } })
    const [p] = place(a, [mine], DEFAULT_ARRANGEMENT)
    const unit = Math.min(a.w, a.h)
    assert.deepEqual(p.box, { x: a.x + 0.25 * a.w - unit / 4, y: a.y + 0.75 * a.h - unit / 4, w: unit / 2, h: unit / 2 })
  })

  test('secondary marks stay in the area, apart, and grow by wrapping', () => {
    const arrangement = arrangementOf('primary-secondary')
    for (const [w, h] of NARROW) {
      const a = area(w, h)
      apart(place(a, many(5), arrangement).slice(1), a)
    }
    const a = { x: 0, y: 0, w: 34, h: 60 }
    assert.ok(smallest(place(a, many(5), arrangement).slice(1)) > smallest(place(a, many(5), arrangement, 0).slice(1)))
  })

  test('in every export layout three marks side by side stay clear of number and status', () => {
    for (const { id: format } of FORMATS) {
      for (const orientation of ORIENTATIONS) {
        const layout = computeLayout({ format, orientation, month: { year: 2026, month: 8 }, announcement: '花'.repeat(80), measure })
        const cell = layout.cells.find((c) => c.date.inMonth)!
        const parts = cellParts(cell, layout.cell, true)
        const placed = place(parts.area, many(3), side('row'), comfortableMark(layout.cell))
        apart(placed, parts.area)
        assert.ok(smallest(placed) >= layout.cell.day * 0.4, `${format} ${orientation}: ${smallest(placed)} for ${layout.cell.day}`)
      }
    }
  })
})
