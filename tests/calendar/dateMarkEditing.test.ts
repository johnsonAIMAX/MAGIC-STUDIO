import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { isoDate, parseIsoDate, previousDay, type CalendarDate } from '../../src/calendar/dates.ts'
import {
  addRule,
  arrangementOn,
  decorationOn,
  EMPTY_DECOR,
  removeMark,
  ruleOf,
  setArrangement,
  setDateExcluded,
  setDayArrangement,
  setMonthArrangement,
  setRuleEnabled,
  setRuleHidden,
  updateMark,
  type DateMarkRule,
  type DecorDoc,
} from '../../src/calendar/dateMarks/decor.ts'
import { addMarkOnDate, applyThenRecord, customizeDate, discardMark, editMarkOnDate, marksOnDate, moveInRule, moveOnDate, newMarkFor, removeMarkOnDate, seededIds, silencedOn, splitRule } from '../../src/calendar/dateMarks/editing.ts'
import { arrangementOf, createMark, type DateMark } from '../../src/calendar/dateMarks/mark.ts'
import type { Schedule } from '../../src/calendar/dateMarks/schedule.ts'
import { draftOf, scheduleFrom, splitProblem, type RuleDraft } from '../../src/calendar/marks/ruleDraft.ts'
import { changedMonth, editDecor, EMPTY_DOC, sameContent, setStatus, statusOf, type CalendarDoc } from '../../src/calendar/model.ts'
import { HISTORY_LIMIT, historyReducer } from '../../src/studio/history.ts'

const DEC = { year: 2026, month: 12 } // Saturdays are 5, 12, 19, 26
const on = (day: number, month = 12, year = 2026): CalendarDate => ({ year, month, day })
const SATURDAY = 5
const mark = (id: string, changes: Partial<Omit<DateMark, 'id'>> = {}) => createMark(id, { asset: 'builtin:rose', ...changes })
const rule = (id: string, schedule: Schedule, marks: DateMark[]): DateMarkRule => ({ id, enabled: true, schedule, marks })
const weekly = () => addRule(EMPTY_DECOR, rule('sat', { type: 'weekly', weekdays: [SATURDAY] }, [mark('wreath')]))
const shown = (d: DecorDoc, day: number, month = 12, year = 2026) => decorationOn(d, on(day, month, year)).marks.map((p) => p.mark.asset ?? p.mark.label)
const markIds = (d: DecorDoc, day: number) => marksOnDate(d, on(day)).map((e) => e.mark.id)

describe('dates for forms', () => {
  test('the day before, across months and years', () => {
    assert.deepEqual(previousDay(on(1, 3, 2028)), on(29, 2, 2028))
    assert.deepEqual(previousDay(on(1, 1, 2027)), on(31, 12, 2026))
    assert.deepEqual(previousDay(on(10)), on(9))
  })

  test('date field values are read digit by digit and refuse impossible dates', () => {
    assert.deepEqual(parseIsoDate('2026-12-05'), on(5))
    assert.equal(isoDate(on(5, 3)), '2026-03-05')
    for (const bad of ['', '2026-02-29', '2026-13-01', '2026-1-1', 'x']) assert.equal(parseIsoDate(bad), null, bad)
  })
})

describe('marks on one date', () => {
  test('add, edit and remove, with several on the same date', () => {
    let d = addMarkOnDate(EMPTY_DECOR, on(12), newMarkFor(EMPTY_DECOR, on(12), 'a', { asset: 'builtin:cake' }), 'own')
    d = addMarkOnDate(d, on(12), newMarkFor(d, on(12), 'b', { label: '新品' }), 'unused')
    assert.deepEqual(markIds(d, 12), ['a', 'b'])
    assert.equal(d.rules.length, 1, 'the date keeps one rule of its own')
    assert.equal(marksOnDate(d, on(12))[1].mark.layer, 1)
    d = editMarkOnDate(d, on(12), 'own', 'a', { opacity: 0.5, rotation: 30 }, seededIds('s')).decor
    assert.equal(ruleOf(d, 'own')!.marks[0].asset, 'builtin:cake')
    assert.equal(ruleOf(d, 'own')!.marks[0].opacity, 0.5)
    d = discardMark(d, 'own', 'a')
    assert.deepEqual(markIds(d, 12), ['b'])
    assert.equal(discardMark(d, 'own', 'b').rules.length, 0, 'an emptied one-date rule goes away')
  })

  test('hidden marks stay listed but are not drawn', () => {
    const d = updateMark(weekly(), 'sat', 'wreath', { visible: false })
    assert.deepEqual(markIds(d, 12), ['wreath'])
    assert.deepEqual(shown(d, 12), [])
  })

  test('Saturdays: one replaced, one added to, one joined by another asset', () => {
    let d = removeMarkOnDate(weekly(), on(12), 'sat', 'wreath', seededIds('a'))
    d = addMarkOnDate(d, on(12), newMarkFor(d, on(12), 'cake', { asset: 'builtin:cake' }), 'r12')
    d = addMarkOnDate(d, on(19), newMarkFor(d, on(19), 'cake19', { asset: 'builtin:cake' }), 'r19')
    d = addMarkOnDate(d, on(26), newMarkFor(d, on(26), 'full', { asset: 'builtin:full' }), 'r26')
    assert.deepEqual(shown(d, 5), ['builtin:rose'])
    assert.deepEqual(shown(d, 12), ['builtin:cake'])
    assert.deepEqual(shown(d, 19), ['builtin:rose', 'builtin:cake'])
    assert.deepEqual(shown(d, 26), ['builtin:rose', 'builtin:full'])
    assert.deepEqual(shown(d, 2, 1, 2027), ['builtin:rose'])
    assert.deepEqual(ruleOf(d, 'sat')!.marks, ruleOf(weekly(), 'sat')!.marks, 'the rule’s marks are untouched')
  })

  test('editing a shared mark for one date copies it and leaves the others alone', () => {
    const before = weekly()
    const result = editMarkOnDate(before, on(12), 'sat', 'wreath', { opacity: 0.4 }, seededIds('x'))
    assert.notEqual(result.markId, 'wreath')
    assert.equal(marksOnDate(result.decor, on(12))[0].mark.opacity, 0.4)
    assert.equal(marksOnDate(result.decor, on(19))[0].mark.opacity, 1)
    assert.deepEqual(editMarkOnDate(before, on(12), 'sat', 'wreath', { opacity: 0.4 }, seededIds('x')).decor, result.decor, 'one seed, one result')
    assert.equal(editMarkOnDate(before, on(12), 'sat', 'wreath', { opacity: 1 }, seededIds('y')).decor, before, 'no change, no copy')
  })

  test('a range rule can be changed for one date too', () => {
    const d = addRule(EMPTY_DECOR, rule('fair', { type: 'range', start: on(10), end: on(14) }, [mark('flag')]))
    const next = removeMarkOnDate(d, on(12), 'fair', 'flag', seededIds('s'))
    assert.deepEqual([10, 11, 12, 13].map((day) => shown(next, day).length), [1, 1, 0, 1])
    assert.deepEqual(silencedOn(next, on(12)).map((s) => s.reason), ['skipped'])
    assert.deepEqual(shown(setDateExcluded(next, 'fair', on(12), false), 12), ['builtin:rose'])
  })

  test('a rule for one date can not skip dates', () => {
    const d = addMarkOnDate(EMPTY_DECOR, on(12), mark('a'), 'own')
    assert.throws(() => setDateExcluded(d, 'own', on(12), true), RangeError)
  })

  test('disabled and month-hidden rules are explained', () => {
    assert.deepEqual(silencedOn(setRuleEnabled(weekly(), 'sat', false), on(5)).map((s) => s.reason), ['disabled'])
    assert.deepEqual(silencedOn(setRuleHidden(weekly(), DEC, 'sat', true), on(5)).map((s) => s.reason), ['hidden-month'])
  })

  test('reordering one date keeps the other dates and the leading mark', () => {
    let d = addMarkOnDate(weekly(), on(12), newMarkFor(weekly(), on(12), 'cake', { asset: 'builtin:cake' }), 'r12')
    d = setArrangement(d, { mode: 'primary-secondary', primaryMarkId: 'wreath', secondaryScale: 0.5, corner: 'top-left', gap: 0 })
    const moved = moveOnDate(d, on(12), 'cake', 'down', seededIds('m'))
    assert.deepEqual(shown(moved, 12), ['builtin:cake', 'builtin:rose'])
    assert.equal(decorationOn(moved, on(12)).primary!.mark.asset, 'builtin:rose')
    assert.deepEqual(markIds(moved, 19), ['wreath'])
    assert.equal(moveOnDate(d, on(12), 'cake', 'up', seededIds('m')), d, 'already on top')
  })

  test('copying a date keeps how it looks', () => {
    const copy = customizeDate(weekly(), on(12), ['sat'], seededIds('c'))
    assert.deepEqual(shown(copy.decor, 12), shown(weekly(), 12))
    assert.equal(copy.copies.size, 1)
  })

  test('reordering inside a rule reaches every date', () => {
    const d = addRule(EMPTY_DECOR, rule('sat', { type: 'weekly', weekdays: [SATURDAY] }, [mark('a', { asset: 'builtin:a' }), mark('b', { asset: 'builtin:b' })]))
    assert.deepEqual(shown(moveInRule(d, 'sat', 'a', 'up'), 19), ['builtin:b', 'builtin:a'])
  })
})

describe('arrangement scopes', () => {
  test('all three modes, most specific scope first', () => {
    let d = setArrangement(weekly(), arrangementOf('side-by-side'))
    assert.equal(arrangementOn(d, on(5)).mode, 'side-by-side')
    d = setMonthArrangement(d, DEC, arrangementOf('primary-secondary'))
    assert.equal(arrangementOn(d, on(5)).mode, 'primary-secondary')
    d = setDayArrangement(d, on(5), arrangementOf('overlay'))
    assert.equal(arrangementOn(d, on(5)).mode, 'overlay')
    assert.equal(arrangementOn(d, on(12)).mode, 'primary-secondary')
    assert.equal(arrangementOn(d, on(2, 1, 2027)).mode, 'side-by-side')
  })
})

describe('ending a rule and starting a later one', () => {
  test('earlier dates keep what they had', () => {
    let d = setDateExcluded(weekly(), 'sat', on(26), true)
    d = setRuleHidden(d, { year: 2027, month: 2 }, 'sat', true)
    const next = splitRule(d, 'sat', on(19), { type: 'weekly', weekdays: [6] }, seededIds('n'))
    assert.deepEqual(ruleOf(next, 'sat')!.schedule, { type: 'weekly', weekdays: [SATURDAY], end: on(18) })
    assert.deepEqual([5, 12, 19, 20].map((day) => shown(next, day).length), [1, 1, 0, 1])
    const later = next.rules[1]
    assert.deepEqual(later.excluded, [on(26)])
    assert.notEqual(later.marks[0].id, 'wreath')
    assert.deepEqual(next.months['2027-02'].hidden, [later.id, 'sat'].sort())
    const edited = updateMark(next, later.id, later.marks[0].id, { opacity: 0.2 })
    assert.equal(marksOnDate(edited, on(5))[0].mark.opacity, 1)
  })

  test('refuses a start outside the rule and a one-date target', () => {
    const d = addRule(EMPTY_DECOR, rule('r', { type: 'range', start: on(10), end: on(20) }, [mark('a')]))
    for (const day of [10, 21]) assert.throws(() => splitRule(d, 'r', on(day), { type: 'range', start: on(day), end: on(25) }, seededIds('n')), RangeError)
    assert.throws(() => splitRule(d, 'r', on(15), { type: 'date', date: on(15) }, seededIds('n')), RangeError)
    assert.ok(splitProblem(d.rules[0].schedule, on(10)))
    assert.equal(splitProblem(d.rules[0].schedule, on(15)), null)
  })

  test('monthly days 29 to 31 still skip short months after a split', () => {
    const d = addRule(EMPTY_DECOR, rule('m', { type: 'monthly', days: [31] }, [mark('a')]))
    const next = splitRule(d, 'm', on(1, 2, 2027), { type: 'monthly', days: [29, 31] }, seededIds('n'))
    assert.deepEqual(shown(next, 31, 12, 2026), ['builtin:rose'])
    assert.deepEqual([shown(next, 28, 2, 2027).length, shown(next, 29, 2, 2028).length, shown(next, 31, 3, 2027).length], [0, 1, 1])
  })
})

describe('the rule form', () => {
  const weeklyDraft: RuleDraft = { type: 'weekly', date: '', start: '2026-12-01', end: '', weekdays: [5], days: [] }

  test('builds schedules, with optional ends on recurring rules', () => {
    assert.deepEqual(scheduleFrom(weeklyDraft), { schedule: { type: 'weekly', weekdays: [5], start: on(1) } })
    assert.deepEqual(scheduleFrom({ ...weeklyDraft, start: '' }, on(19)), { schedule: { type: 'weekly', weekdays: [5], start: on(19) } })
    const schedule: Schedule = { type: 'monthly', days: [31], end: on(31) }
    assert.deepEqual(scheduleFrom(draftOf(schedule)), { schedule })
  })

  test('says what is wrong', () => {
    const bad: RuleDraft[] = [
      { ...weeklyDraft, type: 'range', start: '2026-12-10', end: '2026-12-09' },
      { ...weeklyDraft, type: 'range' },
      { ...weeklyDraft, weekdays: [] },
      { ...weeklyDraft, type: 'monthly' },
      { ...weeklyDraft, type: 'date' },
    ]
    for (const draft of bad) assert.ok('problem' in scheduleFrom(draft))
  })
})

type State = Parameters<typeof historyReducer<CalendarDoc>>[0]
const fresh: State = { past: [], present: EMPTY_DOC, future: [], group: null }
const apply = (s: State, change: (d: DecorDoc) => DecorDoc, group?: string, now = 0) =>
  historyReducer<CalendarDoc>(s, { type: 'set', next: (doc: CalendarDoc) => editDecor(doc, change), group, windowMs: 1000, now, limit: HISTORY_LIMIT, equals: sameContent })
const step = (s: State, type: 'undo' | 'redo') => historyReducer<CalendarDoc>(s, { type })

describe('undo and redo', () => {
  const added = apply(fresh, () => weekly())

  test('one operation that touches several rules is one step', () => {
    const next = apply(added, (d) => removeMarkOnDate(d, on(12), 'sat', 'wreath', seededIds('u')))
    assert.equal(next.past.length, 2)
    const undone = step(next, 'undo')
    assert.deepEqual(undone.present, added.present)
    assert.deepEqual(step(undone, 'redo').present, next.present)
    assert.deepEqual(changedMonth(next.present, added.present), DEC)
  })

  test('a drag is one step, including the copy it makes first', () => {
    let state = apply(added, (d) => editMarkOnDate(d, on(12), 'sat', 'wreath', { opacity: 0.9 }, seededIds('g')).decor, 'drag', 10)
    const copy = marksOnDate(state.present.decor!, on(12))[0]
    for (let i = 8; i >= 2; i--) state = apply(state, (d) => updateMark(d, copy.rule.id, copy.mark.id, { opacity: i / 10 }), 'drag', 20 - i)
    assert.equal(state.past.length, 2)
    assert.deepEqual(step(state, 'undo').present, added.present)
  })

  test('the history limit still applies, and status is never touched', () => {
    let state: State = { ...fresh, present: setStatus(EMPTY_DOC, DEC, [5], 'full') }
    state = apply(state, () => weekly())
    for (let i = 0; i < 60; i++) state = apply(state, (d) => updateMark(d, 'sat', 'wreath', { rotation: i + 1 }))
    assert.equal(state.past.length, HISTORY_LIMIT - 1)
    assert.equal(statusOf(state.present, on(5)), 'full')
    assert.equal(statusOf(apply(state, (d) => removeMark(d, 'sat', 'wreath')).present, on(5)), 'full')
  })
})

describe('recording use', () => {
  test('only after the mark is applied', async () => {
    const order: string[] = []
    const ok = await applyThenRecord(
      () => (order.push('apply'), null),
      async () => (order.push('record'), null),
    )
    assert.deepEqual(order, ['apply', 'record'])
    assert.deepEqual(ok, { applied: true, problem: null })

    let recorded = false
    const refused = await applyThenRecord(
      () => '不行',
      async () => ((recorded = true), null),
    )
    assert.deepEqual([refused.applied, recorded], [false, false])

    const half = await applyThenRecord(
      () => null,
      async () => '空間不足',
    )
    assert.equal(half.applied, true)
    assert.match(half.problem!, /空間不足/)
  })
})
