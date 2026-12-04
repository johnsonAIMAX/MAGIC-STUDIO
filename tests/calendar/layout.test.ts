import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { weeksInMonth, type YearMonth } from '../../src/calendar/dates.ts'
import { FORMATS, ORIENTATIONS } from '../../src/calendar/layouts/formats.ts'
import { computeLayout, type Layout, type Rect } from '../../src/calendar/layouts/layout.ts'
import { SPECS } from '../../src/calendar/layouts/specs.ts'
import { fitText, wrapText, type Measure } from '../../src/calendar/layouts/text.ts'
import { announcementLength } from '../../src/calendar/model.ts'

/** A generous estimate: Chinese is one em wide, everything else 0.62em. */
const measure: Measure = (text, size) => [...text].reduce((w, c) => w + (c.charCodeAt(0) > 0x2e7f ? 1 : 0.62), 0) * size

const FOUR: YearMonth = { year: 2027, month: 2 }
const FIVE: YearMonth = { year: 2026, month: 12 }
const SIX: YearMonth = { year: 2026, month: 8 }
const MONTHS = [FOUR, FIVE, SIX]

const EIGHTY = '本月營業時間為週二至週日上午十一點至晚上七點，週一固定公休。年節禮盒即日起開放預訂，數量有限售完為止。歡迎透過官方帳號私訊洽詢，謝謝大家支持與愛護。祝佳節愉快順心喔！'.slice(0, 80)
const SAMPLES = {
  none: '',
  eighty: EIGHTY,
  plain: '花'.repeat(80),
  punctuation: '花，'.repeat(40),
  latin: 'Open Tue to Sun 11am-7pm. Pre-order holiday gift boxes now via LINE @shop today!',
}

const COMBOS = FORMATS.flatMap((f) => ORIENTATIONS.map((o) => ({ format: f.id, orientation: o, name: `${f.id} ${o}` })))

const bottom = (r: Rect) => r.y + r.h
const right = (r: Rect) => r.x + r.w
const EPS = 0.01
const inside = (r: Rect, outer: Rect) => r.w > 0 && r.h > 0 && r.x >= outer.x - EPS && r.y >= outer.y - EPS && right(r) <= right(outer) + EPS && bottom(r) <= bottom(outer) + EPS
const overlaps = (a: Rect, b: Rect) => a.x < right(b) - EPS && b.x < right(a) - EPS && a.y < bottom(b) - EPS && b.y < bottom(a) - EPS

function blocks(l: Layout): [string, Rect][] {
  const list: [string, Rect][] = [
    ['heading', l.heading.rect],
    ['weekdays', l.weekdays.rect],
    ['grid', l.grid],
    ['legend', l.legend.rect],
    ...l.decorations.map((d, i): [string, Rect] => [`decoration ${i}`, d]),
  ]
  if (l.announcement) list.push(['announcement', l.announcement.rect])
  return list
}

const squash = (s: string) => s.replace(/\s/g, '')

test('test months really have four, five and six weeks; sample text is within the limit', () => {
  assert.deepEqual(
    MONTHS.map((m) => weeksInMonth(m.year, m.month)),
    [4, 5, 6],
  )
  for (const text of Object.values(SAMPLES)) assert.ok(announcementLength(text) <= 80)
  assert.equal(announcementLength(EIGHTY), 80)
})

test('there are ten combinations with the approved sizes', () => {
  assert.equal(COMBOS.length, 10)
  assert.deepEqual(
    FORMATS.map((f) => `${f.id} ${f.sizes.portrait.width}x${f.sizes.portrait.height} ${f.sizes.landscape.width}x${f.sizes.landscape.height}`),
    ['a4 2480x3508 3508x2480', 'ig-feed 1080x1350 1080x864', 'ig-story 1080x1920 1920x1080', 'line 1040x1300 1040x780', 'facebook 1080x1350 1350x1080'],
  )
})

for (const { format, orientation, name } of COMBOS) {
  describe(name, () => {
    const spec = SPECS[format][orientation]
    const cases = MONTHS.flatMap((month) =>
      Object.entries(SAMPLES).map(([sample, announcement]) => ({
        label: `${month.year}-${month.month} ${sample}`,
        month,
        announcement,
        layout: computeLayout({ format, orientation, month, announcement, measure }),
      })),
    )

    test('everything stays inside the margins and no two parts overlap', () => {
      for (const { label, layout } of cases) {
        const list = blocks(layout)
        for (const [what, rect] of list) assert.ok(inside(rect, layout.safe), `${label}: ${what} leaves the safe area`)
        for (let i = 0; i < list.length; i++)
          for (let j = i + 1; j < list.length; j++) assert.ok(!overlaps(list[i][1], list[j][1]), `${label}: ${list[i][0]} overlaps ${list[j][0]}`)
      }
    })

    test('date cells fill whole weeks, stay apart and hold a number and a status', () => {
      for (const { label, month, layout } of cases) {
        assert.equal(layout.cells.length, weeksInMonth(month.year, month.month) * 7, label)
        for (const [i, cell] of layout.cells.entries()) {
          assert.ok(inside(cell, layout.grid), `${label}: cell outside the grid`)
          assert.ok(measure('公休', spec.cell.status) <= cell.w - 4, `${label}: status wider than cell ${cell.w}`)
          assert.ok(cell.h >= spec.cell.day * 1.15 + spec.cell.status * 1.25, `${label}: cell too short ${cell.h}`)
          for (const other of layout.cells.slice(i + 1)) assert.ok(!overlaps(cell, other), `${label}: cells overlap`)
        }
      }
    })

    test('heading and legend text fit their areas', () => {
      for (const { label, layout } of cases) {
        const { heading, legend } = layout
        for (const line of [heading.year, heading.month]) {
          assert.ok(measure(line.text, line.size) <= heading.rect.w, `${label}: "${line.text}" too wide`)
          assert.ok(line.y - line.size / 2 >= heading.rect.y && line.y + line.size / 2 <= bottom(heading.rect), `${label}: "${line.text}" too tall`)
        }
        assert.ok(heading.year.y + heading.year.size / 2 <= heading.month.y - heading.month.size / 2, `${label}: heading lines collide`)
        for (const item of legend.items) assert.ok(item.swatch.x >= legend.rect.x - EPS && item.swatch.x + item.width <= right(legend.rect) + EPS, `${label}: legend too wide`)
      }
    })

    test('80 characters fit at a readable size, complete', () => {
      for (const { label, announcement, layout } of cases) {
        if (!announcement) {
          assert.equal(layout.announcement, null, label)
          continue
        }
        const a = layout.announcement!
        assert.equal(a.small, false, `${label}: shrank to ${a.size}`)
        assert.equal(a.cut, false, label)
        assert.ok(a.size >= spec.announce.min, label)
        assert.ok(a.lines.length * a.lineHeight <= a.textRect.h + EPS, `${label}: too tall`)
        for (const line of a.lines) assert.ok(measure(line, a.size) <= a.textRect.w + EPS, `${label}: line too wide`)
        assert.equal(squash(a.lines.join('')), squash(announcement), `${label}: text changed`)
      }
    })

    test('much longer text is kept whole inside the box and flagged', () => {
      const long = EIGHTY.repeat(8)
      const a = computeLayout({ format, orientation, month: SIX, announcement: long, measure }).announcement!
      assert.equal(a.small, true)
      assert.equal(a.cut, false)
      assert.ok(a.lines.length * a.lineHeight <= a.textRect.h + EPS)
      assert.equal(a.lines.join(''), long)
    })
  })
}

describe('format differences', () => {
  const of = (format: (typeof COMBOS)[number]['format'], orientation: 'portrait' | 'landscape') =>
    computeLayout({ format, orientation, month: SIX, announcement: EIGHTY, measure })

  test('Instagram puts the announcement below the grid, Facebook under the heading', () => {
    assert.ok(of('ig-feed', 'portrait').announcement!.rect.y > of('ig-feed', 'portrait').grid.y)
    const fb = of('facebook', 'portrait')
    assert.ok(fb.announcement!.rect.y < fb.weekdays.rect.y)
    assert.ok(fb.announcement!.rect.y > fb.heading.rect.y)
  })

  test('landscape sets the grid beside the text', () => {
    for (const f of FORMATS) {
      const l = of(f.id, 'landscape')
      assert.ok(l.grid.x >= right(l.announcement!.rect), f.id)
    }
  })

  test('story portrait keeps 310px clear at top and bottom; A4 keeps 12mm margins', () => {
    for (const [, r] of blocks(of('ig-story', 'portrait'))) assert.ok(r.y >= 310 && bottom(r) <= 1920 - 310 + EPS)
    const mm12 = (12 / 25.4) * 300
    for (const o of ORIENTATIONS) assert.ok(of('a4', o).safe.x >= mm12 && of('a4', o).safe.y >= mm12)
  })

  test('without an announcement the grid gets at least as much room', () => {
    for (const { format, orientation } of COMBOS) {
      const empty = computeLayout({ format, orientation, month: SIX, announcement: '  \n ', measure })
      assert.equal(empty.announcement, null)
      assert.ok(empty.grid.h >= of(format, orientation).grid.h - EPS)
    }
  })
})

describe('line breaking', () => {
  const wrap = (text: string, ems: number) => wrapText(text, ems * 10, 10, measure)

  test('breaks Chinese anywhere and keeps typed line breaks', () => {
    assert.deepEqual(wrap('一二三四五', 2), ['一二', '三四', '五'])
    assert.deepEqual(wrap('一\n\n二', 5), ['一', '', '二'])
  })

  test('closing punctuation never starts a line, opening brackets never end one', () => {
    assert.deepEqual(wrap('一二三，四', 3), ['一二', '三，四'])
    assert.deepEqual(wrap('一二「三」', 3), ['一二', '「三」'])
  })

  test('keeps Latin words whole, breaking only words longer than a line', () => {
    assert.deepEqual(wrap('open every day', 7), ['open every', 'day'])
    const lines = wrap('abcdefghij', 3)
    assert.equal(lines.join(''), 'abcdefghij')
    assert.ok(lines.every((l) => measure(l, 10) <= 30))
  })

  test('reports text that no size can hold', () => {
    const a = fitText('字\n'.repeat(500), { width: 100, height: 100, max: 20, min: 10, step: 1, measure })
    assert.equal(a.cut, true)
    assert.ok(a.lines.length * a.lineHeight <= 100)
  })
})
