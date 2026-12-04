import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { addRule, EMPTY_DECOR } from '../../src/calendar/dateMarks/decor.ts'
import { arrangementOf, ARRANGEMENT_MODES, createMark, DEFAULT_ARRANGEMENT, type Arrangement, type DateMark } from '../../src/calendar/dateMarks/mark.ts'
import { FORMATS, ORIENTATIONS } from '../../src/calendar/layouts/formats.ts'
import { computeLayout, type Rect } from '../../src/calendar/layouts/layout.ts'
import type { Measure } from '../../src/calendar/layouts/text.ts'
import { decorationFor, editDecor, EMPTY_DOC } from '../../src/calendar/model.ts'
import { dayLegibility, legibility, posterLegibility } from '../../src/calendar/render/legibility.ts'
import { placeMarks } from '../../src/calendar/render/markLayout.ts'
import type { Pictures } from '../../src/calendar/render/pictures.ts'

const measure: Measure = (text, size) => [...text].length * size
const area: Rect = { x: 0, y: 0, w: 100, h: 100 }
const STATUS = 20
const text = (id: string, changes: Partial<Omit<DateMark, 'id'>> = {}) => createMark(id, { label: '市集', size: { width: 0.9, height: 0.9 }, ...changes })
const art = (id: string, changes: Partial<Omit<DateMark, 'id'>> = {}) => createMark(id, { asset: 'builtin:x', size: { width: 0.9, height: 0.9 }, ...changes })
const read = (marks: DateMark[], arrangement: Arrangement = DEFAULT_ARRANGEMENT) =>
  legibility(area, placeMarks(area, marks.map((mark) => ({ mark, aspect: mark.asset ? 1 : null })), arrangement, null, measure), STATUS)

describe('words that cover each other', () => {
  test('two text marks left at the same place in overlay are reported', () => {
    assert.equal(read([text('a'), text('b', { label: '預訂' })]).covered, true)
  })

  test('moving them apart, or sharing the space side by side, clears the report', () => {
    const half = { width: 0.9, height: 0.4 }
    assert.equal(read([text('a', { size: half, position: { x: 0.5, y: 0.25 } }), text('b', { size: half, position: { x: 0.5, y: 0.75 } })]).covered, false)
    assert.equal(read([text('a'), text('b')], arrangementOf('side-by-side')).covered, false)
  })

  test('artwork hides words only when it is drawn above them', () => {
    assert.equal(read([text('a'), art('b')]).covered, true)
    assert.equal(read([art('b'), text('a')]).covered, false)
  })

  test('a fully transparent mark is not in the way', () => {
    assert.equal(read([text('a'), text('b', { opacity: 0 })]).covered, false)
  })
})

describe('words that are cut off or tiny', () => {
  test('words pushed past the edge are reported, turned or not', () => {
    assert.equal(read([text('a')]).clipped, false)
    assert.equal(read([text('a', { position: { x: 1, y: 0.5 } })]).clipped, true)
    assert.equal(read([text('a', { size: { width: 2, height: 2 }, rotation: 45 })]).clipped, true)
  })

  test('tiny artwork and tiny words are reported', () => {
    assert.equal(read([art('a')]).small, false)
    assert.equal(read([art('a', { size: { width: 0.1, height: 0.1 } })]).small, true)
    assert.equal(read([text('a', { label: '很長的一段標記文字內容' })]).small, true)
  })
})

describe('on the posters', () => {
  const pictures: Pictures = () => ({ state: 'image', url: 'data:image/png;base64,AAAA', aspect: 1 })
  const date = { year: 2026, month: 12, day: 12 }
  const doc = (marks: DateMark[]) => editDecor(EMPTY_DOC, () => addRule(EMPTY_DECOR, { id: 'r', enabled: true, schedule: { type: 'date', date }, marks }))
  const layouts = FORMATS.flatMap(({ id }) => ORIENTATIONS.map((orientation) => computeLayout({ format: id, orientation, month: date, announcement: '本月公告', measure })))

  test('all ten layouts report stacked words and leave a single mark alone', () => {
    assert.equal(layouts.length, 10)
    for (const layout of layouts) {
      const name = `${layout.width}×${layout.height}`
      assert.deepEqual(posterLegibility(layout, doc([text('a'), text('b', { layer: 1 })]), pictures, measure).hidden, [12], name)
      assert.deepEqual(posterLegibility(layout, doc([text('a')]), pictures, measure), { hidden: [], tiny: [] }, name)
      assert.deepEqual(posterLegibility(layout, doc([art('a')]), pictures, measure).hidden, [], name)
    }
  })

  test('a long label shared with two pictures is reported as very small in every layout', () => {
    const crowded = editDecor(doc([text('a', { label: '聖誕節限定禮盒開放預訂中' }), art('b', { layer: 1 }), art('c', { layer: 2 })]), (decor) => ({ ...decor, arrangement: arrangementOf('side-by-side') }))
    for (const layout of layouts) assert.deepEqual(posterLegibility(layout, crowded, pictures, measure).tiny, [12], `${layout.width}×${layout.height}`)
  })

  test('arranged text and artwork never cover each other side by side', () => {
    for (const layout of layouts) {
      const d = doc([text('a'), text('b', { layer: 1 }), art('c', { layer: 2 })])
      const spread = editDecor(d, (decor) => ({ ...decor, arrangement: arrangementOf('side-by-side') }))
      assert.equal(dayLegibility(layout, 12, spread, pictures, measure).covered, false)
    }
  })

  test('reporting never changes the chosen arrangement or the marks', () => {
    for (const mode of ARRANGEMENT_MODES) {
      const d = editDecor(doc([text('a'), text('b', { layer: 1 })]), (decor) => ({ ...decor, arrangement: arrangementOf(mode) }))
      const before = structuredClone(decorationFor(d, date))
      for (const layout of layouts) posterLegibility(layout, d, pictures, measure)
      assert.deepEqual(decorationFor(d, date), before)
    }
  })
})
