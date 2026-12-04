import assert from 'node:assert/strict'
import { after, before, describe, test } from 'node:test'
import { createElement, type ComponentType } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer, type ViteDevServer } from 'vite'
import { addRule, EMPTY_DECOR, type DateDecoration } from '../../src/calendar/dateMarks/decor.ts'
import { arrangementOf, createMark, DEFAULT_ARRANGEMENT, type Arrangement, type DateMark } from '../../src/calendar/dateMarks/mark.ts'
import { FORMATS, ORIENTATIONS, type FormatId, type Orientation } from '../../src/calendar/layouts/formats.ts'
import { computeLayout, type Rect } from '../../src/calendar/layouts/layout.ts'
import type { Measure } from '../../src/calendar/layouts/text.ts'
import { editDecor, EMPTY_DOC, setStatus } from '../../src/calendar/model.ts'
import { cellParts, contain, placeMarks } from '../../src/calendar/render/markLayout.ts'
import { drawnMarks, type MarkPicture, type Pictures } from '../../src/calendar/render/pictures.ts'
import { BUILTIN_ASSETS } from '../../src/library/builtin/index.ts'

const measure: Measure = (text, size) => [...text].length * size
const DEC = { year: 2026, month: 12 }
const area: Rect = { x: 10, y: 20, w: 100, h: 80 }
const mark = (id: string, changes: Partial<Omit<DateMark, 'id'>> = {}) => createMark(id, { asset: 'builtin:x', ...changes })
const inside = (r: Rect, o: Rect) => r.x >= o.x - 1e-6 && r.y >= o.y - 1e-6 && r.x + r.w <= o.x + o.w + 1e-6 && r.y + r.h <= o.y + o.h + 1e-6
const overlaps = (a: Rect, b: Rect) => a.x < b.x + b.w - 1e-6 && b.x < a.x + a.w - 1e-6 && a.y < b.y + b.h - 1e-6 && b.y < a.y + a.h - 1e-6
const place = (marks: DateMark[], arrangement: Arrangement = DEFAULT_ARRANGEMENT, aspect: number | null = 2, primary: string | null = null) =>
  placeMarks(
    area,
    marks.map((m) => ({ mark: m, aspect })),
    arrangement,
    primary,
    measure,
  )

describe('room for date number and status', () => {
  test('in every format, orientation and month shape the mark area keeps clear of both', () => {
    for (const { id: format } of FORMATS) {
      for (const orientation of ORIENTATIONS) {
        for (const month of [DEC, { year: 2026, month: 8 }, { year: 2027, month: 2 }]) {
          const layout = computeLayout({ format, orientation, month, announcement: '花'.repeat(80), measure })
          for (const cell of layout.cells) {
            const parts = cellParts(cell, layout.cell, true)
            const name = `${format} ${orientation} ${month.month}`
            assert.ok(inside(parts.area, cell) && inside(parts.number, cell) && inside(parts.status!, cell), name)
            assert.ok(!overlaps(parts.area, parts.number) && !overlaps(parts.area, parts.status!) && !overlaps(parts.number, parts.status!), name)
            assert.ok(Math.min(parts.area.w, parts.area.h) >= layout.cell.day * 0.5, `${name}: ${parts.area.w} × ${parts.area.h}`)
          }
        }
      }
    }
  })

  test('the small month grid cells leave room too', () => {
    for (const [w, h] of [[42, 54], [34, 54], [90, 74]]) {
      const parts = cellParts({ x: 0, y: 0, w, h }, { day: 13, status: 12 }, true)
      assert.ok(Math.min(parts.area.w, parts.area.h) >= 15, `${w}×${h}: ${parts.area.w}×${parts.area.h}`)
    }
  })
})

describe('placing marks', () => {
  test('artwork keeps its proportions whatever box it gets', () => {
    for (const aspect of [0.25, 1, 3.5]) {
      for (const size of [{ width: 2, height: 0.2 }, { width: 0.2, height: 2 }, { width: 1, height: 1 }]) {
        const [p] = place([mark('a', { size })], DEFAULT_ARRANGEMENT, aspect)
        assert.ok(Math.abs(p.art!.w / p.art!.h - aspect) < 1e-9)
        assert.ok(inside(p.art!, p.box))
      }
    }
    assert.deepEqual(contain({ x: 0, y: 0, w: 10, h: 10 }, 2), { x: 0, y: 2.5, w: 10, h: 5 })
  })

  test('overlay uses each mark’s own position and size, in layer order', () => {
    const placed = place([mark('a', { position: { x: 0, y: 0 }, size: { width: 0.5, height: 0.5 } }), mark('b')])
    assert.deepEqual(placed.map((p) => p.mark.id), ['a', 'b'])
    assert.deepEqual(placed[0].box, { x: -10, y: 0, w: 40, h: 40 })
  })

  test('side by side shares the area without overlapping, either way round', () => {
    for (const direction of ['row', 'column'] as const) {
      const placed = place([mark('a', { size: { width: 2, height: 2 } }), mark('b'), mark('c')], { mode: 'side-by-side', direction, gap: 0.1 })
      for (const [i, p] of placed.entries()) {
        assert.ok(inside(p.box, area))
        for (const other of placed.slice(i + 1)) assert.ok(!overlaps(p.box, other.box))
      }
    }
  })

  test('primary and secondary: the leader is drawn first, the rest shrink into the corner', () => {
    const marks = [mark('a'), mark('b'), mark('c')]
    const placed = place(marks, arrangementOf('primary-secondary'), 1, 'b')
    assert.deepEqual(placed.map((p) => p.mark.id), ['b', 'a', 'c'])
    assert.ok(placed[1].box.w < placed[0].box.w)
    for (const p of placed.slice(1)) {
      assert.ok(inside(p.box, area))
      assert.ok(p.box.y + p.box.h / 2 > area.y + area.h / 2, 'bottom corner')
    }
    assert.equal(place(marks, arrangementOf('primary-secondary'))[0].mark.id, 'c', 'topmost leads by default')
  })

  test('long labels shrink to fit and are never cut', () => {
    const label = '聖誕節限定禮盒開放預訂'
    const [p] = place([mark('a', { asset: null, label })], DEFAULT_ARRANGEMENT, null)
    assert.equal(p.art, null)
    assert.deepEqual(p.text!.lines, [label])
    assert.ok(measure(label, p.text!.size) <= p.box.w + 1e-6)
  })
})

describe('missing artwork', () => {
  const missing: Pictures = () => ({ state: 'missing' })
  const day = (marks: DateMark[]): DateDecoration => ({ marks: marks.map((m) => ({ ruleId: 'r', mark: m })), arrangement: DEFAULT_ARRANGEMENT, primary: null })

  test('exports leave it out but keep its words; editing screens show a placeholder', () => {
    const decoration = day([mark('a'), mark('b', { label: '預訂' })])
    assert.deepEqual(drawnMarks(area, decoration, missing, measure).map((d) => [d.mark.id, d.art]), [['b', null]])
    const edited = drawnMarks(area, decoration, missing, measure, { keepEmpty: true })
    assert.equal(edited.length, 2)
    assert.ok(edited[0].art)
  })
})

describe('the poster, which PNG and PDF are made from', () => {
  let server: ViteDevServer
  let CalendarPoster: ComponentType<Record<string, unknown>>
  before(async () => {
    server = await createServer({ appType: 'custom', logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true } })
    CalendarPoster = (await server.ssrLoadModule('/src/calendar/CalendarPoster.tsx')).CalendarPoster
  })
  after(() => server.close())

  const rose = BUILTIN_ASSETS.find((a) => a.categories.includes('botanical'))!
  const truck = BUILTIN_ASSETS.find((a) => a.id === 'builtin:delivery-truck')!
  const PHOTO = 'data:image/png;base64,AAAA'
  const pictures: Pictures = (id): MarkPicture => {
    const builtin = BUILTIN_ASSETS.find((a) => a.id === id)
    if (builtin) return { state: 'art', art: builtin.art, tintable: builtin.tintable === true }
    return id === 'user:photo' ? { state: 'image', url: PHOTO, aspect: 1.5 } : { state: 'missing' }
  }
  const tint = { tint: '#00ff00', text: null }
  const doc = editDecor(setStatus(EMPTY_DOC, DEC, [12], 'full'), () =>
    addRule(EMPTY_DECOR, {
      id: 'r',
      enabled: true,
      schedule: { type: 'date', date: { ...DEC, day: 12 } },
      marks: [
        createMark('multi', { asset: rose.id, color: tint, layer: 1 }),
        createMark('mono', { asset: truck.id, color: tint, rotation: 45, opacity: 0.5, layer: 2 }),
        createMark('mine', { asset: 'user:photo', color: tint, layer: 0 }),
        createMark('gone', { asset: 'user:gone', layer: 3 }),
        createMark('off', { asset: rose.id, visible: false }),
      ],
    }),
  )
  const render = (format: FormatId, orientation: Orientation, d = doc) =>
    renderToStaticMarkup(
      createElement(CalendarPoster, { layout: computeLayout({ format, orientation, month: DEC, announcement: '', measure }), doc: d, design: { theme: 'botanical', artwork: {} }, label: 'x', pictures, measure }),
    )

  test('all ten layouts draw the visible marks, self-contained, with number and status on top', () => {
    for (const { id } of FORMATS) {
      for (const orientation of ORIENTATIONS) {
        const svg = render(id, orientation)
        assert.deepEqual([...svg.matchAll(/data-mark="([^"]+)"/g)].map((m) => m[1]), ['mine', 'multi', 'mono'])
        const cell = svg.slice(svg.indexOf('data-day="12"'))
        assert.ok(cell.indexOf('data-part="marks"') < cell.indexOf('data-part="number"'))
        assert.ok(cell.indexOf('data-part="number"') < cell.indexOf('data-part="status"'))
        assert.doesNotMatch(svg, /blob:|href="http/)
      }
    }
  })

  test('only single-colour artwork is tinted; rotation, opacity and proportions are kept', () => {
    const svg = render('a4', 'portrait')
    const group = (id: string) => svg.split('data-mark="').find((part) => part.startsWith(`${id}"`))!
    assert.match(group('mono'), /#00ff00/)
    assert.match(group('mono'), /opacity="0.5" transform="rotate\(45 /)
    assert.doesNotMatch(group('multi'), /#00ff00/)
    assert.ok(svg.includes(`href="${PHOTO}" preserveAspectRatio="xMidYMid meet"`))
    assert.doesNotMatch(svg, /preserveAspectRatio="none"/)
  })

  test('a calendar without marks is drawn without any mark layer', () => {
    assert.doesNotMatch(render('line', 'landscape', EMPTY_DOC), /data-part="marks"/)
  })
})
