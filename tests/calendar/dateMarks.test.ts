import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import type { CalendarDate, Weekday } from '../../src/calendar/dates.ts'
import { isAssetId } from '../../src/calendar/dateMarks/assets.ts'
import {
  addMark,
  addRule,
  arrangementOn,
  changedDecorMonth,
  decorationOn,
  EMPTY_DECOR,
  isDateExcluded,
  isEmptyDecor,
  isRuleHidden,
  newMarkId,
  newRuleId,
  removeMark,
  removeRule,
  ruleOccursOn,
  ruleOf,
  sameDecor,
  setArrangement,
  setDateExcluded,
  setDayArrangement,
  setMonthArrangement,
  setRuleEnabled,
  setRuleEnd,
  setRuleHidden,
  updateMark,
  updateRule,
  type DateMarkRule,
  type DecorDoc,
} from '../../src/calendar/dateMarks/decor.ts'
import { ARRANGEMENT_MODES, arrangementOf, checkArrangement, checkMark, createMark, DEFAULT_ARRANGEMENT, type Arrangement, type DateMark } from '../../src/calendar/dateMarks/mark.ts'
import { checkSchedule, daysOccurring, occursOn, type Schedule } from '../../src/calendar/dateMarks/schedule.ts'
import {
  changedMonth,
  copyPlan,
  copyPrevious,
  countStatuses,
  decorationFor,
  decorOf,
  editDecor,
  EMPTY_DOC,
  hasContent,
  monthOf,
  sameContent,
  setAnnouncement,
  setStatus,
  statusOf,
  toggleWeekly,
  type CalendarDoc,
} from '../../src/calendar/model.ts'

const DEC = { year: 2026, month: 12 } // starts on Tuesday; Mondays are 7, 14, 21, 28
const JAN = { year: 2027, month: 1 }
const on = (day: number, ym = DEC): CalendarDate => ({ ...ym, day })
const MONDAY = 0
const FRIDAY = 4

const mark = (id: string, changes: Partial<Omit<DateMark, 'id'>> = {}) => createMark(id, { asset: 'builtin:rose', ...changes })
const rule = (id: string, schedule: Schedule, marks: DateMark[] = [mark(`${id}-m`)]): DateMarkRule => ({ id, enabled: true, schedule, marks })
const single = (date: CalendarDate): Schedule => ({ type: 'date', date })
const withRules = (...rules: DateMarkRule[]) => rules.reduce(addRule, EMPTY_DECOR)
const ids = (decor: DecorDoc, date: CalendarDate) => decorationOn(decor, date).marks.map((p) => p.mark.id)

describe('rule types', () => {
  test('a single date', () => {
    const s = single(on(24))
    assert.deepEqual(daysOccurring(s, DEC), [24])
    assert.deepEqual(daysOccurring(s, JAN), [])
    assert.equal(occursOn(s, { year: 2027, month: 12, day: 24 }), false)
  })

  test('a continuous range includes both ends', () => {
    assert.deepEqual(daysOccurring({ type: 'range', start: on(10), end: on(12) }, DEC), [10, 11, 12])
    assert.deepEqual(daysOccurring({ type: 'range', start: on(10), end: on(10) }, DEC), [10])
  })

  test('weekly: selected weekdays of any month', () => {
    const s: Schedule = { type: 'weekly', weekdays: [MONDAY, FRIDAY] }
    assert.deepEqual(daysOccurring(s, DEC), [4, 7, 11, 14, 18, 21, 25, 28])
    assert.deepEqual(daysOccurring(s, JAN), [1, 4, 8, 11, 15, 18, 22, 25, 29])
    assert.equal(occursOn(s, { year: 1999, month: 3, day: 1 }), true) // a Monday
  })

  test('monthly: selected day numbers of any month', () => {
    const s: Schedule = { type: 'monthly', days: [1, 15] }
    assert.deepEqual(daysOccurring(s, DEC), [1, 15])
    assert.deepEqual(daysOccurring(s, { year: 2031, month: 2 }), [1, 15])
  })

  test('monthly 29, 30 and 31 are skipped, never moved, when a month lacks them', () => {
    const s: Schedule = { type: 'monthly', days: [29, 30, 31] }
    assert.deepEqual(daysOccurring(s, JAN), [29, 30, 31])
    assert.deepEqual(daysOccurring(s, { year: 2027, month: 2 }), [])
    assert.deepEqual(daysOccurring(s, { year: 2028, month: 2 }), [29]) // leap year
    assert.deepEqual(daysOccurring(s, { year: 2100, month: 2 }), []) // not a leap year
    assert.deepEqual(daysOccurring(s, { year: 2000, month: 2 }), [29])
    assert.deepEqual(daysOccurring(s, { year: 2027, month: 4 }), [29, 30])
    assert.equal(occursOn(s, { year: 2027, month: 2, day: 28 }), false)
    assert.equal(occursOn(s, { year: 2027, month: 3, day: 1 }), false)
  })

  test('ranges cross months', () => {
    const s: Schedule = { type: 'range', start: { year: 2027, month: 1, day: 30 }, end: { year: 2027, month: 3, day: 2 } }
    assert.deepEqual(daysOccurring(s, JAN), [30, 31])
    assert.equal(daysOccurring(s, { year: 2027, month: 2 }).length, 28)
    assert.deepEqual(daysOccurring(s, { year: 2027, month: 3 }), [1, 2])
    assert.deepEqual(daysOccurring(s, { year: 2027, month: 4 }), [])
  })

  test('ranges cross years', () => {
    const s: Schedule = { type: 'range', start: on(30), end: on(2, JAN) }
    assert.deepEqual(daysOccurring(s, DEC), [30, 31])
    assert.deepEqual(daysOccurring(s, JAN), [1, 2])
    assert.deepEqual(daysOccurring(s, { year: 2026, month: 1 }), [])
    assert.deepEqual(daysOccurring(s, { year: 2027, month: 12 }), [])
  })

  test('the first and last supported years work', () => {
    const s: Schedule = { type: 'range', start: { year: 1, month: 1, day: 1 }, end: { year: 9999, month: 12, day: 31 } }
    assert.equal(occursOn(checkSchedule(s), { year: 99, month: 6, day: 15 }), true)
  })

  test('choices are sorted and repeats dropped', () => {
    assert.deepEqual(checkSchedule({ type: 'weekly', weekdays: [4, 0, 4] }), { type: 'weekly', weekdays: [0, 4] })
    assert.deepEqual(checkSchedule({ type: 'monthly', days: [31, 2, 2] }), { type: 'monthly', days: [2, 31] })
  })
})

describe('invalid dates and rules', () => {
  const invalid: [string, unknown][] = [
    ['30 February', single({ year: 2027, month: 2, day: 30 })],
    ['29 February of a common year', single({ year: 2027, month: 2, day: 29 })],
    ['day 0', single(on(0))],
    ['month 13', single({ year: 2026, month: 13, day: 1 })],
    ['year 0', single({ year: 0, month: 1, day: 1 })],
    ['a fractional day', single(on(1.5))],
    ['a date string', { type: 'date', date: '2026-12-24' }],
    ['a missing date', { type: 'date' }],
    ['a backwards range', { type: 'range', start: on(2, JAN), end: on(30) }],
    ['a range with an impossible end', { type: 'range', start: on(1), end: on(32) }],
    ['no weekdays', { type: 'weekly', weekdays: [] }],
    ['weekday 7', { type: 'weekly', weekdays: [7] }],
    ['a weekday name', { type: 'weekly', weekdays: ['mon'] }],
    ['no days of the month', { type: 'monthly', days: [] }],
    ['day 32', { type: 'monthly', days: [32] }],
    ['day 0 of the month', { type: 'monthly', days: [0] }],
    ['an unknown type', { type: 'yearly' }],
    ['nothing', null],
  ]
  for (const [name, schedule] of invalid) {
    test(`rejects ${name}`, () => assert.throws(() => checkSchedule(schedule as Schedule), RangeError))
  }

  test('rejects asking about a date that does not exist', () => {
    assert.throws(() => occursOn({ type: 'monthly', days: [31] }, { year: 2027, month: 2, day: 31 }), RangeError)
    assert.throws(() => decorationOn(EMPTY_DECOR, { year: 2027, month: 2, day: 31 }), RangeError)
  })

  test('rejects malformed rules and leaves the calendar unchanged', () => {
    const decor = withRules(rule('a', single(on(1))))
    const bad = [
      rule('a', single(on(2)), [mark('x')]), // rule id taken
      rule('b', single(on(2)), [mark('a-m')]), // mark id taken by another rule
      rule('b', single(on(2)), [mark('x'), mark('x')]), // mark id twice
      rule('', single(on(2)), []),
      rule('has space', single(on(2)), []),
      { ...rule('b', single(on(2))), enabled: 'yes' },
      { ...rule('b', single(on(2))), marks: undefined },
    ]
    for (const input of bad) assert.throws(() => addRule(decor, input as DateMarkRule), RangeError)
    assert.equal(decor.rules.length, 1)
    assert.throws(() => updateRule(decor, 'missing', { enabled: false }), RangeError)
    assert.throws(() => updateRule(decor, 'a', { schedule: { type: 'weekly', weekdays: [] } }), RangeError)
    assert.throws(() => addMark(decor, 'a', mark('a-m')), RangeError)
    assert.throws(() => updateMark(decor, 'a', 'missing', { opacity: 0 }), RangeError)
    assert.throws(() => setRuleHidden(decor, DEC, 'missing', true), RangeError)
    assert.throws(() => setMonthArrangement(decor, { year: 2026, month: 13 }, DEFAULT_ARRANGEMENT), RangeError)
    assert.throws(() => setDayArrangement(decor, { year: 2027, month: 2, day: 30 }, DEFAULT_ARRANGEMENT), RangeError)
  })
})

describe('marks', () => {
  test('defaults: centred, upright, solid and visible', () => {
    assert.deepEqual(createMark('m', { label: '特賣' }), {
      id: 'm',
      asset: null,
      label: '特賣',
      color: { tint: null, text: null },
      size: { width: 0.6, height: 0.6 },
      position: { x: 0.5, y: 0.5 },
      rotation: 0,
      opacity: 1,
      layer: 0,
      visible: true,
    })
  })

  test('keeps every setting, normalising angle, colour case and line breaks', () => {
    const m = mark('m', {
      asset: 'user:7f3a',
      label: '母親節\r\n優惠',
      color: { tint: '#AA5566', text: '#FFFFFF' },
      size: { width: 1.2, height: 0.4 },
      position: { x: 0, y: 1 },
      rotation: 270,
      opacity: 0.35,
      layer: -3,
      visible: false,
    })
    assert.equal(m.label, '母親節\n優惠')
    assert.deepEqual(m.color, { tint: '#aa5566', text: '#ffffff' })
    assert.equal(m.rotation, -90)
    assert.equal(mark('n', { rotation: -180 }).rotation, 180)
    assert.ok(Object.is(mark('n', { rotation: -360 }).rotation, 0))
    assert.deepEqual([m.size, m.position, m.opacity, m.layer, m.visible], [{ width: 1.2, height: 0.4 }, { x: 0, y: 1 }, 0.35, -3, false])
  })

  test('long labels are never shortened', () => {
    const label = '很長的說明'.repeat(100)
    assert.equal(mark('m', { label }).label, label)
  })

  const invalid: [string, Record<string, unknown>][] = [
    ['neither artwork nor label', { asset: null, label: '  ' }],
    ['an asset without a namespace', { asset: 'rose' }],
    ['a web address as an asset', { asset: 'https://example.com/rose.png' }],
    ['picture data as an asset', { asset: 'data:image/png;base64,AAAA' }],
    ['a named colour', { color: { tint: 'red', text: null } }],
    ['zero width', { size: { width: 0, height: 1 } }],
    ['oversize height', { size: { width: 1, height: 2.1 } }],
    ['a position outside the cell', { position: { x: 1.1, y: 0 } }],
    ['a rotation beyond a turn', { rotation: 361 }],
    ['opacity above 1', { opacity: 1.01 }],
    ['NaN opacity', { opacity: NaN }],
    ['a fractional layer', { layer: 1.5 }],
    ['a layer out of range', { layer: 1000 }],
    ['visibility as text', { visible: 'no' }],
  ]
  for (const [name, changes] of invalid) {
    test(`rejects ${name}`, () => assert.throws(() => checkMark({ ...mark('m'), ...changes } as DateMark), RangeError))
  }

  test('asset ids come from the built-in or the user namespace', () => {
    assert.ok(isAssetId('builtin:rose-01'))
    assert.ok(isAssetId('user:3b9c2f10-aaaa'))
    assert.ok(!isAssetId('user:'))
    assert.ok(!isAssetId('other:rose'))
    assert.ok(!isAssetId(null))
  })

  test('stored marks are copies, so later changes to the input do not reach the calendar', () => {
    const input = mark('m')
    const decor = withRules(rule('a', single(on(1)), [input]))
    input.position.x = 0
    assert.equal(ruleOf(decor, 'a')!.marks[0].position.x, 0.5)
  })
})

describe('several marks and rules on one date', () => {
  test('one rule can put several marks on a date, bottom layer first', () => {
    const decor = withRules(rule('a', single(on(24)), [mark('top', { layer: 5 }), mark('bottom', { layer: -1 }), mark('mid')]))
    assert.deepEqual(ids(decor, on(24)), ['bottom', 'mid', 'top'])
    assert.deepEqual(ids(decor, on(23)), [])
  })

  test('all four rule types can apply to the same date; equal layers keep rule order', () => {
    const decor = withRules(
      rule('one', single(on(14))),
      rule('span', { type: 'range', start: on(10), end: on(20) }),
      rule('week', { type: 'weekly', weekdays: [MONDAY] }),
      rule('month', { type: 'monthly', days: [14] }),
    )
    assert.deepEqual(ids(decor, on(14)), ['one-m', 'span-m', 'week-m', 'month-m'])
    assert.deepEqual(decorationOn(decor, on(14)).marks.map((p) => p.ruleId), ['one', 'span', 'week', 'month'])
    assert.deepEqual(ids(decor, on(21)), ['week-m'])
  })

  test('hidden marks are not shown but are kept', () => {
    let decor = withRules(rule('a', single(on(1)), [mark('x'), mark('y')]))
    decor = updateMark(decor, 'a', 'x', { visible: false })
    assert.deepEqual(ids(decor, on(1)), ['y'])
    assert.equal(ruleOf(decor, 'a')!.marks.length, 2)
  })

  test('marks can be added, edited and removed one at a time', () => {
    let decor = withRules(rule('a', single(on(1)), []))
    decor = addMark(addMark(decor, 'a', mark('x')), 'a', mark('y'))
    const y = ruleOf(decor, 'a')!.marks[1]
    decor = updateMark(decor, 'a', 'x', { label: '新品', rotation: 15 })
    assert.deepEqual(ruleOf(decor, 'a')!.marks.map((m) => m.id), ['x', 'y'])
    assert.deepEqual(ruleOf(decor, 'a')!.marks[1], y)
    decor = removeMark(decor, 'a', 'x')
    assert.deepEqual(ids(decor, on(1)), ['y'])
    assert.equal(removeMark(decor, 'a', 'x'), decor)
  })
})

describe('stable ids and independent rules', () => {
  const base = withRules(rule('a', single(on(1))), rule('b', { type: 'weekly', weekdays: [MONDAY] }), rule('c', { type: 'monthly', days: [1] }))

  test('new ids are unique', () => {
    assert.equal(new Set(Array.from({ length: 100 }, newRuleId)).size, 100)
    assert.equal(new Set(Array.from({ length: 100 }, newMarkId)).size, 100)
  })

  test('editing a rule keeps its id and place, and leaves the others as they were', () => {
    const next = updateRule(base, 'b', { schedule: { type: 'monthly', days: [9] } })
    assert.deepEqual(next.rules.map((r) => r.id), ['a', 'b', 'c'])
    assert.equal(next.rules[0], base.rules[0])
    assert.equal(next.rules[2], base.rules[2])
    assert.deepEqual(base.rules[1].schedule, { type: 'weekly', weekdays: [0] }) // the old snapshot is intact
    const sneaky = updateRule(base, 'b', { id: 'z' } as object)
    assert.equal(sneaky, base)
  })

  test('a rule can be disabled, enabled again and removed on its own', () => {
    const off = setRuleEnabled(base, 'a', false)
    assert.deepEqual(ids(off, on(1)), ['c-m'])
    assert.ok(sameDecor(setRuleEnabled(off, 'a', true), base))
    const gone = removeRule(base, 'c')
    assert.deepEqual(gone.rules.map((r) => r.id), ['a', 'b'])
    assert.equal(removeRule(gone, 'c'), gone)
  })

  test('changes that change nothing return the same object', () => {
    assert.equal(setRuleEnabled(base, 'a', true), base)
    assert.equal(updateRule(base, 'b', { schedule: { type: 'weekly', weekdays: [MONDAY, MONDAY] } }), base)
    assert.equal(updateMark(base, 'a', 'a-m', { opacity: 1 }), base)
    assert.equal(setArrangement(base, null), base)
    assert.equal(setMonthArrangement(base, DEC, null), base)
    assert.equal(setDayArrangement(base, on(1), null), base)
    assert.equal(setRuleHidden(base, DEC, 'a', false), base)
  })

  test('a rule can be left out of one month without changing it', () => {
    const decor = setRuleHidden(base, DEC, 'b', true)
    assert.equal(decor.rules, base.rules)
    assert.ok(isRuleHidden(decor, DEC, 'b'))
    assert.deepEqual(ids(decor, on(7)), [])
    assert.deepEqual(ids(decor, on(4, JAN)), ['b-m'])
    assert.ok(sameDecor(setRuleHidden(decor, DEC, 'b', false), base))
  })

  test('removing a rule also forgets its monthly adjustments', () => {
    const decor = setRuleHidden(base, DEC, 'b', true)
    assert.deepEqual(removeRule(decor, 'b').months, {})
  })
})

describe('arrangements', () => {
  test('there are three modes, each with a valid starting point', () => {
    assert.deepEqual(ARRANGEMENT_MODES, ['overlay', 'side-by-side', 'primary-secondary'])
    for (const mode of ARRANGEMENT_MODES) assert.deepEqual(checkArrangement(arrangementOf(mode)), arrangementOf(mode))
  })

  const invalid: [string, unknown][] = [
    ['an unknown mode', { mode: 'grid' }],
    ['a bad direction', { mode: 'side-by-side', direction: 'diagonal', gap: 0 }],
    ['a missing gap', { mode: 'side-by-side', direction: 'row' }],
    ['a negative gap', { mode: 'side-by-side', direction: 'row', gap: -0.1 }],
    ['too small a secondary scale', { mode: 'primary-secondary', primaryMarkId: null, secondaryScale: 0, corner: 'top-left', gap: 0 }],
    ['an unknown corner', { mode: 'primary-secondary', primaryMarkId: null, secondaryScale: 0.5, corner: 'middle', gap: 0 }],
    ['an empty primary id', { mode: 'primary-secondary', primaryMarkId: '', secondaryScale: 0.5, corner: 'top-left', gap: 0 }],
    ['nothing', null],
  ]
  for (const [name, input] of invalid) {
    test(`rejects ${name}`, () => assert.throws(() => setArrangement(EMPTY_DECOR, (input ?? 1) as Arrangement), RangeError))
  }

  test('a date follows itself, then its month, then the calendar, then overlay', () => {
    const row = arrangementOf('side-by-side')
    const lead = arrangementOf('primary-secondary')
    const column: Arrangement = { mode: 'side-by-side', direction: 'column', gap: 0 }
    assert.deepEqual(arrangementOn(EMPTY_DECOR, on(1)), { mode: 'overlay' })
    let decor = setArrangement(EMPTY_DECOR, row)
    decor = setMonthArrangement(decor, DEC, lead)
    decor = setDayArrangement(decor, on(24), column)
    assert.deepEqual(arrangementOn(decor, on(24)), column)
    assert.deepEqual(arrangementOn(decor, on(23)), lead)
    assert.deepEqual(arrangementOn(decor, on(24, JAN)), row)
  })

  test('undoing every adjustment leaves nothing behind', () => {
    let decor = setDayArrangement(setMonthArrangement(setArrangement(EMPTY_DECOR, arrangementOf('side-by-side')), DEC, DEFAULT_ARRANGEMENT), on(2), DEFAULT_ARRANGEMENT)
    decor = setDayArrangement(setMonthArrangement(setArrangement(decor, null), DEC, null), on(2), null)
    assert.ok(isEmptyDecor(decor))
  })

  test('the primary mark is the chosen one, otherwise the topmost', () => {
    const decor = withRules(rule('a', single(on(1)), [mark('x', { layer: 2 }), mark('y')]))
    const choose = (primaryMarkId: string | null) => setArrangement(decor, { ...arrangementOf('primary-secondary'), primaryMarkId } as Arrangement)
    assert.equal(decorationOn(choose('y'), on(1)).primary?.mark.id, 'y')
    assert.equal(decorationOn(choose(null), on(1)).primary?.mark.id, 'x')
    assert.equal(decorationOn(choose('elsewhere'), on(1)).primary?.mark.id, 'x')
    assert.equal(decorationOn(choose('y'), on(2)).primary, null)
    assert.equal(decorationOn(decor, on(1)).primary, null)
  })

  test('arranging never changes the marks own positions', () => {
    const decor = withRules(rule('a', single(on(1)), [mark('x', { position: { x: 0.2, y: 0.8 } })]))
    const next = setArrangement(decor, arrangementOf('side-by-side'))
    assert.equal(next.rules, decor.rules)
  })
})

describe('in the calendar', () => {
  const sale = rule('sale', single(on(24)))
  const weekly = rule('weekly', { type: 'weekly', weekdays: [MONDAY] })
  const add = (doc: CalendarDoc, r: DateMarkRule) => editDecor(doc, (d) => addRule(d, r))

  test('an empty calendar has no decoration and keeps its old shape', () => {
    assert.deepEqual(EMPTY_DOC, { months: {} })
    assert.equal(decorOf(EMPTY_DOC), EMPTY_DECOR)
    assert.deepEqual(decorationFor(EMPTY_DOC, on(1)), { marks: [], arrangement: DEFAULT_ARRANGEMENT, primary: null })
    assert.equal(editDecor(EMPTY_DOC, (d) => d), EMPTY_DOC)
  })

  test('decoration never changes business status', () => {
    let doc = setStatus(toggleWeekly(EMPTY_DOC, DEC, MONDAY), DEC, [24], 'full')
    const statuses = () => Array.from({ length: 31 }, (_, i) => statusOf(doc, on(i + 1))).join()
    const before = statuses()
    const months = doc.months
    doc = add(add(doc, sale), weekly)
    doc = editDecor(doc, (d) => updateMark(d, 'sale', 'sale-m', { label: '公休', opacity: 0.5 }))
    doc = editDecor(doc, (d) => setRuleHidden(setArrangement(d, arrangementOf('side-by-side')), DEC, 'weekly', true))
    assert.equal(statuses(), before)
    doc = editDecor(doc, (d) => removeRule(removeRule(setArrangement(d, null), 'sale'), 'weekly'))
    assert.equal(statuses(), before)
    assert.equal(doc.months, months)
    assert.equal('decor' in doc, false)
  })

  test('changing business status never changes decoration', () => {
    const doc = add(add(EMPTY_DOC, sale), weekly)
    let next = setStatus(doc, DEC, [7, 24], 'closed')
    next = setStatus(next, DEC, [7, 24], 'open')
    next = toggleWeekly(next, DEC, MONDAY)
    next = setAnnouncement(next, DEC, '聖誕快樂')
    assert.equal(next.decor, doc.decor)
    assert.deepEqual(countStatuses(next, DEC), { open: 27, full: 0, closed: 4 })
  })

  test('recurring rules apply to any month, including months never edited', () => {
    const doc = add(EMPTY_DOC, weekly)
    assert.equal(decorationFor(doc, { year: 2031, month: 6, day: 2 }).marks.length, 1)
    assert.deepEqual(doc.months, {})
  })

  test('copying the previous month copies no marks, rules or date mark settings', () => {
    let doc = setAnnouncement(toggleWeekly(EMPTY_DOC, DEC, MONDAY), DEC, '公告')
    doc = add(add(doc, sale), weekly)
    doc = editDecor(doc, (d) => setDayArrangement(setMonthArrangement(setRuleHidden(d, DEC, 'weekly', true), DEC, arrangementOf('side-by-side')), on(24), DEFAULT_ARRANGEMENT))
    const copied = copyPrevious(doc, JAN)
    assert.equal(copied.decor, doc.decor)
    assert.equal(decorOf(copied).months['2027-01'], undefined)
    assert.equal(decorationFor(copied, on(24, JAN)).marks.length, 0)
    assert.equal(decorationFor(copied, on(4, JAN)).marks.length, 1) // the weekly rule itself reaches January
    assert.deepEqual(monthOf(copied, JAN).weeklyClosed, [MONDAY as Weekday])
  })

  test('date marks alone do not make the previous month copyable', () => {
    const doc = editDecor(add(EMPTY_DOC, sale), (d) => setMonthArrangement(d, DEC, arrangementOf('side-by-side')))
    assert.equal(copyPlan(doc, JAN).kind, 'unavailable')
    assert.equal(copyPrevious(doc, JAN), doc)
  })

  test('date marks count as unsaved content', () => {
    assert.ok(hasContent(add(EMPTY_DOC, weekly)))
    assert.ok(hasContent(editDecor(EMPTY_DOC, (d) => setArrangement(d, arrangementOf('side-by-side')))))
    assert.ok(!hasContent(editDecor(add(EMPTY_DOC, weekly), (d) => removeRule(d, 'weekly'))))
  })

  test('history sees every decoration change, even one that belongs to no single month', () => {
    const doc = add(EMPTY_DOC, weekly)
    for (const next of [
      add(doc, sale),
      editDecor(doc, (d) => setRuleEnabled(d, 'weekly', false)),
      editDecor(doc, (d) => updateMark(d, 'weekly', 'weekly-m', { opacity: 0.9 })),
      editDecor(doc, (d) => setArrangement(d, arrangementOf('side-by-side'))),
      editDecor(doc, (d) => removeRule(d, 'weekly')),
    ]) {
      assert.ok(!sameContent(doc, next))
      assert.ok(!sameContent(next, doc))
    }
    assert.ok(!sameContent(EMPTY_DOC, doc))
  })

  test('a change that is undone by hand reads as the same content', () => {
    const doc = add(setStatus(EMPTY_DOC, DEC, [1], 'full'), weekly)
    const round = editDecor(editDecor(doc, (d) => setRuleHidden(d, DEC, 'weekly', true)), (d) => setRuleHidden(d, DEC, 'weekly', false))
    assert.notEqual(round, doc)
    assert.ok(sameContent(doc, round))
    assert.equal(changedMonth(doc, round), null)
  })

  test('undo can show the month of a change that has one', () => {
    const doc = add(EMPTY_DOC, weekly)
    assert.deepEqual(changedMonth(doc, add(doc, sale)), DEC)
    assert.deepEqual(changedMonth(add(doc, sale), doc), DEC)
    assert.deepEqual(changedMonth(doc, editDecor(doc, (d) => setRuleHidden(d, JAN, 'weekly', true))), JAN)
    assert.deepEqual(changedMonth(doc, editDecor(doc, (d) => setDayArrangement(d, on(2, JAN), DEFAULT_ARRANGEMENT))), JAN)
    assert.equal(changedMonth(doc, editDecor(doc, (d) => setRuleEnabled(d, 'weekly', false))), null)
    assert.equal(changedMonth(doc, editDecor(doc, (d) => setArrangement(d, arrangementOf('side-by-side')))), null)
    assert.equal(changedDecorMonth(EMPTY_DECOR, EMPTY_DECOR), null)
  })

  test('removing a hidden recurring rule names no single month', () => {
    const decor = setRuleHidden(withRules(weekly), JAN, 'weekly', true)
    assert.equal(changedDecorMonth(decor, removeRule(decor, 'weekly')), null)
  })

  test('month edits keep the decoration', () => {
    const doc = add(EMPTY_DOC, sale)
    for (const next of [setStatus(doc, DEC, [1], 'full'), toggleWeekly(doc, JAN, MONDAY), setAnnouncement(doc, DEC, 'x')]) assert.equal(next.decor, doc.decor)
  })

  test('the calendar stays plain data that survives a JSON round trip', () => {
    const doc = editDecor(add(add(EMPTY_DOC, sale), weekly), (d) => setDayArrangement(d, on(24), arrangementOf('primary-secondary')))
    assert.deepEqual(JSON.parse(JSON.stringify(doc)), doc)
  })
})

describe('periods of recurring rules', () => {
  const mondays: Schedule = { type: 'weekly', weekdays: [MONDAY] }

  test('both ends are included', () => {
    assert.deepEqual(daysOccurring({ ...mondays, start: on(14), end: on(21) }, DEC), [14, 21])
    assert.deepEqual(daysOccurring({ type: 'monthly', days: [1, 10, 20], start: on(10), end: on(20) }, DEC), [10, 20])
    assert.deepEqual(daysOccurring({ ...mondays, start: on(15), end: on(20) }, DEC), [])
  })

  test('only a start date leaves the future open', () => {
    const s: Schedule = { ...mondays, start: on(21) }
    assert.deepEqual(daysOccurring(s, DEC), [21, 28])
    assert.deepEqual(daysOccurring(s, { year: 2026, month: 11 }), [])
    assert.equal(occursOn(s, { year: 9999, month: 1, day: 4 }), true)
  })

  test('only an end date leaves the past open', () => {
    const s: Schedule = { type: 'monthly', days: [5], end: on(5) }
    assert.deepEqual(daysOccurring(s, DEC), [5])
    assert.deepEqual(daysOccurring(s, JAN), [])
    assert.equal(occursOn(s, { year: 1, month: 1, day: 5 }), true)
  })

  test('periods cross years and still skip missing days', () => {
    const s: Schedule = { type: 'monthly', days: [31], start: on(31), end: { year: 2027, month: 3, day: 31 } }
    const months = [DEC, JAN, { year: 2027, month: 2 }, { year: 2027, month: 3 }, { year: 2027, month: 4 }]
    assert.deepEqual(months.map((m) => daysOccurring(s, m)), [[31], [31], [], [31], []])
  })

  test('missing ends are not stored', () => {
    assert.deepEqual(checkSchedule({ ...mondays, start: undefined, end: undefined }), mondays)
    assert.deepEqual(Object.keys(checkSchedule({ ...mondays, end: on(1) })), ['type', 'weekdays', 'end'])
  })

  test('rejects impossible or backwards periods', () => {
    const bad: object[] = [
      { start: on(2), end: on(1) },
      { start: on(2, JAN), end: on(30) },
      { start: { year: 2027, month: 2, day: 29 } },
      { end: '2026-12-31' },
      { start: null },
    ]
    for (const bounds of bad) {
      assert.throws(() => checkSchedule({ ...mondays, ...bounds }), RangeError)
      assert.throws(() => checkSchedule({ type: 'monthly', days: [1], ...bounds }), RangeError)
    }
  })

  test('ending a rule keeps earlier dates and everything saved about it', () => {
    let decor = withRules(rule('a', mondays), rule('b', mondays), rule('manual', single(on(28))))
    decor = setRuleHidden(setDateExcluded(decor, 'a', on(7), true), JAN, 'a', true)
    const ended = setRuleEnd(decor, 'a', on(14))
    assert.deepEqual(ids(ended, on(14)), ['a-m', 'b-m'])
    assert.deepEqual(ids(ended, on(21)), ['b-m'])
    assert.deepEqual(ids(ended, on(28)), ['b-m', 'manual-m'])
    assert.deepEqual(ids(ended, { year: 2026, month: 11, day: 30 }), ['a-m', 'b-m'])
    assert.deepEqual(ids(ended, on(7)), ['b-m'])
    assert.equal(ended.months, decor.months)
    assert.equal(ended.rules[1], decor.rules[1])
    assert.equal(ended.rules[2], decor.rules[2])
    assert.deepEqual(ruleOf(ended, 'a')!.marks, ruleOf(decor, 'a')!.marks)
    assert.deepEqual(ruleOf(ended, 'a')!.excluded, [on(7)])
    assert.equal(setRuleEnd(ended, 'a', on(14)), ended)
    assert.ok(sameDecor(setRuleEnd(ended, 'a', null), decor))
  })

  test('setting an end keeps the start, and cannot precede it', () => {
    const decor = withRules(rule('a', { ...mondays, start: on(14) }))
    assert.deepEqual(ruleOf(setRuleEnd(decor, 'a', on(21)), 'a')!.schedule, { ...mondays, start: on(14), end: on(21) })
    assert.throws(() => setRuleEnd(decor, 'a', on(13)), RangeError)
  })

  test('only recurring rules can be ended this way', () => {
    const decor = withRules(rule('a', single(on(1))), rule('b', { type: 'range', start: on(1), end: on(3) }))
    for (const id of ['a', 'b', 'missing']) assert.throws(() => setRuleEnd(decor, id, on(2)), RangeError)
  })
})

describe('skipping single occurrences', () => {
  const base = withRules(
    rule('week', { type: 'weekly', weekdays: [MONDAY] }),
    rule('month', { type: 'monthly', days: [14] }),
    rule('manual', single(on(14))),
  )

  test('suppresses only that rule on only that date', () => {
    const decor = setDateExcluded(base, 'week', on(14), true)
    assert.deepEqual(ids(decor, on(14)), ['month-m', 'manual-m'])
    assert.deepEqual(ids(decor, on(7)), ['week-m'])
    assert.deepEqual(ids(decor, on(21)), ['week-m'])
    assert.equal(decor.rules[1], base.rules[1])
    assert.equal(decor.rules[2], base.rules[2])
    assert.equal(decor.months, base.months)
    assert.equal(ruleOccursOn(ruleOf(decor, 'week')!, on(14)), false)
  })

  test('works for monthly rules', () => {
    const decor = setDateExcluded(base, 'month', on(14, JAN), true)
    assert.deepEqual(ids(decor, on(14, JAN)), [])
    assert.deepEqual(ids(decor, on(14)), ['week-m', 'month-m', 'manual-m'])
  })

  test('each exclusion is added and removed on its own, and kept in order', () => {
    let decor = setDateExcluded(base, 'week', on(4, JAN), true)
    decor = setDateExcluded(decor, 'week', on(7), true)
    assert.deepEqual(ruleOf(decor, 'week')!.excluded, [on(7), on(4, JAN)])
    assert.equal(setDateExcluded(decor, 'week', on(7), true), decor)
    assert.equal(setDateExcluded(decor, 'week', on(21), false), decor)
    decor = setDateExcluded(decor, 'week', on(4, JAN), false)
    assert.ok(isDateExcluded(ruleOf(decor, 'week')!, on(7)))
    assert.deepEqual(ids(decor, on(4, JAN)), ['week-m'])
    decor = setDateExcluded(decor, 'week', on(7), false)
    assert.equal('excluded' in ruleOf(decor, 'week')!, false)
    assert.ok(sameDecor(decor, base))
  })

  test('survives other edits to the rule', () => {
    let decor = setDateExcluded(base, 'week', on(7), true)
    decor = updateMark(decor, 'week', 'week-m', { opacity: 0.5 })
    decor = setRuleEnabled(setRuleEnabled(decor, 'week', false), 'week', true)
    decor = updateRule(decor, 'week', { schedule: { type: 'weekly', weekdays: [FRIDAY] } })
    assert.deepEqual(ruleOf(decor, 'week')!.excluded, [on(7)]) // dormant: not a Friday
    decor = updateRule(decor, 'week', { schedule: { type: 'weekly', weekdays: [MONDAY] } })
    assert.deepEqual(ids(decor, on(7)), [])
  })

  test('turning the rule into a one-off needs the exclusions cleared on purpose', () => {
    const decor = setDateExcluded(base, 'week', on(7), true)
    assert.throws(() => updateRule(decor, 'week', { schedule: single(on(7)) }), RangeError)
    assert.deepEqual(ids(updateRule(decor, 'week', { schedule: single(on(7)), excluded: [] }), on(7)), ['week-m'])
  })

  test('rejects exclusions that make no sense', () => {
    assert.throws(() => setDateExcluded(base, 'manual', on(14), true), RangeError)
    assert.throws(() => setDateExcluded(base, 'missing', on(14), true), RangeError)
    assert.throws(() => setDateExcluded(base, 'week', { year: 2027, month: 2, day: 29 }, true), RangeError)
    assert.throws(() => updateRule(base, 'week', { excluded: ['2026-12-07'] as unknown as CalendarDate[] }), RangeError)
    assert.throws(() => updateRule(base, 'week', { excluded: on(7) as unknown as CalendarDate[] }), RangeError)
    assert.throws(() => addRule(EMPTY_DECOR, { ...rule('r', single(on(1))), excluded: [on(1)] }), RangeError)
  })

  test('listed dates are copied, sorted and not repeated', () => {
    const input = [on(21), on(7), on(21)]
    const decor = addRule(EMPTY_DECOR, { ...rule('r', { type: 'weekly', weekdays: [MONDAY] }), excluded: input })
    input[1].day = 28
    assert.deepEqual(ruleOf(decor, 'r')!.excluded, [on(7), on(21)])
  })

  test('is a history step that undo can show, and leaves status and copying alone', () => {
    const doc = setStatus(editDecor(EMPTY_DOC, () => base), DEC, [14], 'full')
    const skipped = editDecor(doc, (d) => setDateExcluded(d, 'week', on(4, JAN), true))
    assert.ok(!sameContent(doc, skipped))
    assert.deepEqual(changedMonth(doc, skipped), JAN)
    assert.deepEqual(changedMonth(skipped, doc), JAN)
    assert.equal(skipped.months, doc.months)
    assert.equal(statusOf(skipped, on(14)), 'full')
    assert.ok(sameContent(doc, editDecor(skipped, (d) => setDateExcluded(d, 'week', on(4, JAN), false))))
    assert.equal(copyPrevious(skipped, JAN).decor, skipped.decor)
    const twoMonths = editDecor(doc, (d) => updateRule(d, 'week', { excluded: [on(7), on(4, JAN)] }))
    assert.equal(changedMonth(doc, twoMonths), null)
  })

  test('ending a rule stays on the current month in undo', () => {
    const doc = editDecor(EMPTY_DOC, () => base)
    const ended = editDecor(doc, (d) => setRuleEnd(d, 'week', on(14)))
    assert.ok(!sameContent(doc, ended))
    assert.equal(changedMonth(doc, ended), null)
    assert.deepEqual(JSON.parse(JSON.stringify(ended)), ended)
  })
})
