import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import type { CalendarDate } from '../../src/calendar/dates.ts'
import { addRule, decorationOn, EMPTY_DECOR, isDateExcluded, ruleOf, setArrangement, setDateExcluded, setDayArrangement, setRuleHidden, updateMark, type DateMarkRule, type DecorDoc } from '../../src/calendar/dateMarks/decor.ts'
import { addMarkOnDate, editMarkOnDate, marksOnDate, moveOnDate, newMarkFor, overriddenOn, removeMarkOnDate, restoreRuleOnDate, seededIds, splitRule } from '../../src/calendar/dateMarks/editing.ts'
import { arrangementOf, createMark } from '../../src/calendar/dateMarks/mark.ts'
import type { Schedule } from '../../src/calendar/dateMarks/schedule.ts'
import { editDecor, EMPTY_DOC, sameContent, setStatus, statusOf, type CalendarDoc } from '../../src/calendar/model.ts'
import { HISTORY_LIMIT, historyReducer } from '../../src/studio/history.ts'

const DEC = { year: 2026, month: 12 } // Saturdays are 5, 12, 19, 26
const on = (day: number): CalendarDate => ({ ...DEC, day })
const mark = (id: string, asset = id) => createMark(id, { asset: `builtin:${asset}` })
const rule = (id: string, schedule: Schedule, ...marks: string[]): DateMarkRule => ({ id, enabled: true, schedule, marks: marks.map((m) => mark(m)) })
/** Saturdays carry a wreath and a ribbon; the 10th–14th carry a flag. */
const base = () => addRule(addRule(EMPTY_DECOR, rule('sat', { type: 'weekly', weekdays: [5] }, 'wreath', 'ribbon')), rule('fair', { type: 'range', start: on(10), end: on(14) }, 'flag'))
const shown = (d: DecorDoc, day = 12) => decorationOn(d, on(day)).marks.map((p) => p.mark.asset!.slice('builtin:'.length)).sort()
const edit = (d: DecorDoc, ruleId: string, markId: string, seed: string) => editMarkOnDate(d, on(12), ruleId, markId, { opacity: 0.5 }, seededIds(seed)).decor
const withCake = (d: DecorDoc) => addMarkOnDate(d, on(12), newMarkFor(d, on(12), 'cake', { asset: 'builtin:cake' }), 'own')
const ids = (d: DecorDoc) => overriddenOn(d, on(12)).map((r) => r.id)

describe('restoring the original rule on one date', () => {
  test('a changed mark goes back, with nothing duplicated', () => {
    const changed = edit(base(), 'sat', 'wreath', 'a')
    assert.deepEqual(ids(changed), ['sat'])
    const restored = restoreRuleOnDate(changed, on(12), 'sat')
    assert.deepEqual(shown(restored), ['flag', 'ribbon', 'wreath'])
    assert.deepEqual(marksOnDate(restored, on(12)).map((e) => e.mark.opacity), [1, 1, 1])
    assert.deepEqual(restored, base(), 'no trace is left')
    assert.deepEqual(ids(restored), [])
  })

  test('manual marks and other rules’ adjustments stay, even in the same one-date rule', () => {
    // The manual mark joins the one-date rule that holds the copies.
    let d = withCake(edit(base(), 'sat', 'wreath', 'a'))
    assert.equal(d.rules.filter((r) => r.schedule.type === 'date').length, 1)
    d = edit(d, 'fair', 'flag', 'b')
    const flagCopy = marksOnDate(d, on(12)).find((e) => e.mark.source?.rule === 'fair')!.mark
    const restored = restoreRuleOnDate(d, on(12), 'sat')
    assert.deepEqual(shown(restored), ['cake', 'flag', 'ribbon', 'wreath'])
    assert.deepEqual(marksOnDate(restored, on(12)).find((e) => e.mark.source?.rule === 'fair')!.mark, flagCopy)
    assert.deepEqual(ids(restored), ['fair'])
    assert.ok(isDateExcluded(ruleOf(restored, 'fair')!, on(12)))
    const both = restoreRuleOnDate(restored, on(12), 'fair')
    assert.deepEqual(shown(both), ['cake', 'flag', 'ribbon', 'wreath'])
    assert.deepEqual(marksOnDate(both, on(12)).filter((e) => e.mark.source).length, 0)
  })

  test('a removed mark, a skipped date and a replaced picture all come back', () => {
    for (const changed of [
      removeMarkOnDate(base(), on(12), 'sat', 'wreath', seededIds('r')),
      setDateExcluded(base(), 'sat', on(12), true),
      editMarkOnDate(base(), on(12), 'sat', 'wreath', { asset: 'builtin:cake' }, seededIds('p')).decor,
    ]) {
      assert.deepEqual(shown(restoreRuleOnDate(changed, on(12), 'sat')), ['flag', 'ribbon', 'wreath'])
    }
  })

  test('other dates, month settings and arrangements are not touched', () => {
    let d = setRuleHidden(setDayArrangement(base(), on(12), arrangementOf('side-by-side')), { year: 2027, month: 1 }, 'sat', true)
    d = editMarkOnDate(d, on(19), 'sat', 'wreath', { rotation: 20 }, seededIds('o')).decor
    const restored = restoreRuleOnDate(edit(d, 'sat', 'wreath', 'a'), on(12), 'sat')
    assert.deepEqual(restored, d)
    assert.equal(marksOnDate(restored, on(19)).find((e) => e.mark.source)!.mark.rotation, 20)
  })

  test('a chosen leading mark leads through its copy and again after restoring', () => {
    const led = setArrangement(base(), { mode: 'primary-secondary', primaryMarkId: 'wreath', secondaryScale: 0.5, corner: 'top-left', gap: 0 })
    const changed = edit(led, 'sat', 'wreath', 'a')
    assert.equal(decorationOn(changed, on(12)).primary!.mark.source!.mark, 'wreath')
    assert.equal(decorationOn(restoreRuleOnDate(changed, on(12), 'sat'), on(12)).primary!.mark.id, 'wreath')
  })

  test('reordering a date, then restoring one rule, keeps the other rule’s copies', () => {
    const moved = moveOnDate(withCake(base()), on(12), 'cake', 'down', seededIds('m'))
    assert.deepEqual(ids(moved).sort(), ['fair', 'sat'])
    const restored = restoreRuleOnDate(moved, on(12), 'sat')
    assert.deepEqual(shown(restored), ['cake', 'flag', 'ribbon', 'wreath'])
    assert.deepEqual(ids(restored), ['fair'])
  })

  test('after a rule is split, a later copy restores the new rule', () => {
    const changed = editMarkOnDate(base(), on(19), 'sat', 'wreath', { opacity: 0.5 }, seededIds('a')).decor
    const split = splitRule(changed, 'sat', on(15), { type: 'weekly', weekdays: [5] }, seededIds('s'))
    const later = overriddenOn(split, on(19)).map((r) => r.id)
    assert.deepEqual(later, ['rule-s-0'])
    assert.deepEqual(shown(restoreRuleOnDate(split, on(19), later[0]), 19), ['ribbon', 'wreath'])
  })

  test('refuses a one-date rule, and does nothing where nothing was changed', () => {
    assert.throws(() => restoreRuleOnDate(withCake(base()), on(12), 'own'), RangeError)
    const d = base()
    assert.equal(restoreRuleOnDate(d, on(12), 'sat'), d)
  })

  test('restoring is one undo step and leaves business status alone', () => {
    type State = Parameters<typeof historyReducer<CalendarDoc>>[0]
    const apply = (s: State, change: (d: DecorDoc) => DecorDoc) => historyReducer<CalendarDoc>(s, { type: 'set', next: (doc: CalendarDoc) => editDecor(doc, change), windowMs: 0, now: 0, limit: HISTORY_LIMIT, equals: sameContent })
    const changed = apply({ past: [], present: setStatus(EMPTY_DOC, DEC, [12], 'full'), future: [], group: null }, () => withCake(edit(base(), 'sat', 'wreath', 'a')))
    const restored = apply(changed, (d) => restoreRuleOnDate(d, on(12), 'sat'))
    assert.equal(restored.past.length, changed.past.length + 1)
    assert.equal(statusOf(restored.present, on(12)), 'full')
    const undone = historyReducer<CalendarDoc>(restored, { type: 'undo' })
    assert.deepEqual(undone.present, changed.present)
    assert.deepEqual(historyReducer<CalendarDoc>(undone, { type: 'redo' }).present, restored.present)
  })

  test('where a copy came from survives edits and is validated', () => {
    const changed = edit(base(), 'sat', 'wreath', 'a')
    const copy = marksOnDate(changed, on(12)).find((e) => e.mark.source?.mark === 'wreath')!
    const again = updateMark(changed, copy.rule.id, copy.mark.id, { rotation: 5 })
    assert.deepEqual(marksOnDate(again, on(12)).find((e) => e.mark.id === copy.mark.id)!.mark.source, { rule: 'sat', mark: 'wreath' })
    assert.throws(() => createMark('x', { asset: 'builtin:a', source: { rule: '', mark: 'm' } }), RangeError)
  })
})
