import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import {
  ANNOUNCEMENT_LIMIT,
  announcementLength,
  changedMonth,
  copyPlan,
  copyPrevious,
  countStatuses,
  dayRange,
  EMPTY_DOC,
  hasContent,
  monthKey,
  monthOf,
  parseMonthKey,
  sameContent,
  setAnnouncement,
  setStatus,
  setTheme,
  statusOf,
  toggleWeekly,
} from '../../src/calendar/model.ts'

const DEC = { year: 2026, month: 12 } // starts on Tuesday; Mondays are 7, 14, 21, 28
const JAN = { year: 2027, month: 1 }
const on = (day: number, ym = DEC) => ({ ...ym, day })
const MONDAY = 0

describe('status priority', () => {
  test('every day is 營業 by default', () => {
    assert.equal(statusOf(EMPTY_DOC, on(7)), 'open')
    assert.deepEqual(countStatuses(EMPTY_DOC, DEC), { open: 31, full: 0, closed: 0 })
  })

  test('a weekly closing day closes every such weekday of that month only', () => {
    const doc = toggleWeekly(EMPTY_DOC, DEC, MONDAY)
    for (const d of [7, 14, 21, 28]) assert.equal(statusOf(doc, on(d)), 'closed')
    assert.equal(statusOf(doc, on(8)), 'open')
    assert.equal(statusOf(doc, on(4, JAN)), 'open') // a Monday in the next month
    assert.equal(countStatuses(doc, DEC).closed, 4)
  })

  test("a day's own mark wins over the weekly rule, whichever came first", () => {
    let doc = setStatus(EMPTY_DOC, DEC, [7], 'full')
    doc = toggleWeekly(doc, DEC, MONDAY)
    assert.equal(statusOf(doc, on(7)), 'full')
    doc = setStatus(doc, DEC, [14], 'open') // open one particular Monday
    assert.equal(statusOf(doc, on(14)), 'open')
    assert.equal(statusOf(doc, on(21)), 'closed')
  })

  test('removing the weekly rule keeps marked days', () => {
    let doc = toggleWeekly(EMPTY_DOC, DEC, MONDAY)
    doc = setStatus(doc, DEC, [7], 'full')
    doc = toggleWeekly(doc, DEC, MONDAY)
    assert.equal(statusOf(doc, on(7)), 'full')
    assert.equal(statusOf(doc, on(14)), 'open')
  })
})

describe('marking', () => {
  test('returning an ordinary day to 營業 removes its mark', () => {
    const doc = setStatus(setStatus(EMPTY_DOC, DEC, [3], 'closed'), DEC, [3], 'open')
    assert.deepEqual(monthOf(doc, DEC).marks, {})
    assert.equal(hasContent(doc), false)
  })

  test('changing nothing returns the same object', () => {
    assert.equal(setStatus(EMPTY_DOC, DEC, [1, 2, 3], 'open'), EMPTY_DOC)
    const full = setStatus(EMPTY_DOC, DEC, [5], 'full')
    assert.equal(setStatus(full, DEC, [5], 'full'), full)
    const weekly = toggleWeekly(EMPTY_DOC, DEC, MONDAY)
    assert.equal(setStatus(weekly, DEC, [7], 'closed'), weekly)
  })

  test('never mutates the previous snapshot', () => {
    const before = setStatus(EMPTY_DOC, DEC, [1], 'full')
    const copy = JSON.stringify(before)
    setStatus(before, DEC, [2, 3], 'closed')
    toggleWeekly(before, DEC, 6)
    assert.equal(JSON.stringify(before), copy)
    assert.deepEqual(EMPTY_DOC, { months: {} })
  })

  test('months are independent, across a year change too', () => {
    const doc = setStatus(setStatus(EMPTY_DOC, DEC, [31], 'full'), JAN, [1], 'closed')
    assert.equal(statusOf(doc, on(31)), 'full')
    assert.equal(statusOf(doc, on(1, JAN)), 'closed')
    assert.equal(statusOf(doc, on(31, JAN)), 'open')
  })

  test('rejects days that do not exist', () => {
    assert.throws(() => setStatus(EMPTY_DOC, { year: 2026, month: 2 }, [29], 'full'), RangeError)
    assert.doesNotThrow(() => setStatus(EMPTY_DOC, { year: 2028, month: 2 }, [29], 'full'))
  })

  test('weekly closing days stay sorted and toggle off', () => {
    let doc = toggleWeekly(toggleWeekly(EMPTY_DOC, DEC, 6), DEC, 1)
    assert.deepEqual(monthOf(doc, DEC).weeklyClosed, [1, 6])
    doc = toggleWeekly(doc, DEC, 6)
    assert.deepEqual(monthOf(doc, DEC).weeklyClosed, [1])
  })
})

describe('ranges', () => {
  test('either order, including a single day', () => {
    assert.deepEqual(dayRange(3, 6), [3, 4, 5, 6])
    assert.deepEqual(dayRange(6, 3), [3, 4, 5, 6])
    assert.deepEqual(dayRange(9, 9), [9])
  })

  test('marks a whole range', () => {
    const doc = setStatus(EMPTY_DOC, DEC, dayRange(24, 27), 'full')
    assert.equal(countStatuses(doc, DEC).full, 4)
  })
})

describe('keys and changes', () => {
  test('month keys', () => {
    assert.equal(monthKey(DEC), '2026-12')
    assert.equal(monthKey({ year: 7, month: 3 }), '0007-03')
    assert.deepEqual(parseMonthKey('0007-03'), { year: 7, month: 3 })
  })

  test('finds the month that changed', () => {
    const a = setStatus(EMPTY_DOC, DEC, [1], 'full')
    const b = setStatus(a, JAN, [2], 'closed')
    assert.deepEqual(changedMonth(a, b), JAN)
    assert.deepEqual(changedMonth(b, a), JAN)
    assert.deepEqual(changedMonth(EMPTY_DOC, a), DEC)
    assert.equal(changedMonth(b, b), null)
  })
})

describe('announcement', () => {
  test('is stored per month and counts as content', () => {
    const doc = setAnnouncement(EMPTY_DOC, DEC, '歲末公告')
    assert.equal(monthOf(doc, DEC).announcement, '歲末公告')
    assert.equal(monthOf(doc, JAN).announcement, '')
    assert.equal(hasContent(doc), true)
    assert.deepEqual(changedMonth(EMPTY_DOC, doc), DEC)
  })

  test('the same text changes nothing; typing and erasing compares equal', () => {
    assert.equal(setAnnouncement(EMPTY_DOC, DEC, ''), EMPTY_DOC)
    const typed = setAnnouncement(EMPTY_DOC, DEC, '早')
    assert.equal(sameContent(EMPTY_DOC, typed), false)
    assert.equal(sameContent(EMPTY_DOC, setAnnouncement(typed, DEC, '')), true)
  })

  test('long text is kept whole and line breaks are normalised', () => {
    const long = '花'.repeat(200)
    assert.equal(monthOf(setAnnouncement(EMPTY_DOC, DEC, long), DEC).announcement, long)
    assert.equal(monthOf(setAnnouncement(EMPTY_DOC, DEC, 'a\r\nb'), DEC).announcement, 'a\nb')
  })

  test('counts characters as a reader does, without line breaks', () => {
    assert.equal(announcementLength(''), 0)
    assert.equal(announcementLength('本月公休'), 4)
    assert.equal(announcementLength('休\n息\r\n中'), 3)
    assert.equal(announcementLength('👨‍👩‍👧𠮷！'), 3)
    assert.equal(announcementLength('字'.repeat(ANNOUNCEMENT_LIMIT)), 80)
  })
})

describe('copy previous month', () => {
  const NOV = { year: 2026, month: 11 }
  const source = () => {
    let doc = toggleWeekly(EMPTY_DOC, NOV, MONDAY)
    doc = setAnnouncement(doc, NOV, '週一公休')
    return setStatus(doc, NOV, [20], 'full')
  }

  test('copies weekly closing days and announcement, never the day marks', () => {
    const before = source()
    assert.deepEqual(copyPlan(before, DEC), { kind: 'ready', from: NOV })
    const doc = copyPrevious(before, DEC)
    assert.deepEqual(monthOf(doc, DEC), { marks: {}, weeklyClosed: [MONDAY], announcement: '週一公休', design: { theme: 'botanical', artwork: {} } })
    assert.equal(statusOf(doc, on(20)), 'open')
    assert.equal(monthOf(doc, NOV), monthOf(before, NOV))
  })

  test("asks before replacing, and keeps this month's own marks", () => {
    let before = setStatus(source(), DEC, [24, 25], 'full')
    assert.equal(copyPlan(before, DEC).kind, 'ready') // marks alone are not replaced
    before = toggleWeekly(before, DEC, 6)
    assert.equal(copyPlan(before, DEC).kind, 'overwrite')
    const doc = copyPrevious(before, DEC)
    assert.deepEqual(monthOf(doc, DEC).weeklyClosed, [MONDAY])
    assert.deepEqual(monthOf(doc, DEC).marks, { 24: 'full', 25: 'full' })
  })

  test('replaces with empty settings too', () => {
    const before = setAnnouncement(setStatus(EMPTY_DOC, NOV, [1], 'full'), DEC, '舊公告')
    assert.equal(copyPlan(before, DEC).kind, 'overwrite')
    assert.equal(monthOf(copyPrevious(before, DEC), DEC).announcement, '')
  })

  test('copying twice changes nothing the second time', () => {
    const once = copyPrevious(source(), DEC)
    assert.equal(copyPlan(once, DEC).kind, 'same')
    assert.equal(copyPrevious(once, DEC), once)
  })

  test('unavailable unless the immediately previous month was edited', () => {
    assert.equal(copyPlan(EMPTY_DOC, DEC).kind, 'unavailable')
    const doc = source()
    assert.equal(copyPlan(doc, JAN).kind, 'unavailable') // November is two months back
    assert.equal(copyPrevious(doc, JAN), doc)
    assert.deepEqual(copyPlan(doc, { year: 1, month: 1 }), { kind: 'unavailable', from: null })
  })

  test('works from December into January', () => {
    const doc = copyPrevious(setAnnouncement(EMPTY_DOC, DEC, '新年快樂'), JAN)
    assert.equal(monthOf(doc, JAN).announcement, '新年快樂')
  })
})

describe('theme', () => {
  const NOV = { year: 2026, month: 11 }

  test('is chosen per month, counts as content and can be set back', () => {
    const doc = setTheme(EMPTY_DOC, DEC, 'cute')
    assert.equal(monthOf(doc, DEC).design.theme, 'cute')
    assert.equal(monthOf(doc, JAN).design.theme, 'botanical')
    assert.equal(hasContent(doc), true)
    assert.deepEqual(changedMonth(EMPTY_DOC, doc), DEC)
    assert.equal(setTheme(doc, DEC, 'cute'), doc)
    assert.equal(hasContent(setTheme(doc, DEC, 'botanical')), false)
  })

  test('is copied from the previous month, with its artwork choices', () => {
    let doc = setTheme(EMPTY_DOC, NOV, 'scenery')
    doc = { months: { ...doc.months, '2026-11': { ...monthOf(doc, NOV), design: { theme: 'scenery', artwork: { end: 'teacup' } } } } }
    doc = setStatus(doc, DEC, [24], 'full')
    assert.equal(copyPlan(doc, DEC).kind, 'ready')
    const copied = copyPrevious(doc, DEC)
    assert.deepEqual(monthOf(copied, DEC).design, { theme: 'scenery', artwork: { end: 'teacup' } })
    assert.deepEqual(monthOf(copied, DEC).marks, { 24: 'full' })
  })

  test('replacing a different theme asks first', () => {
    const doc = setTheme(setTheme(EMPTY_DOC, NOV, 'minimal'), DEC, 'cute')
    assert.equal(copyPlan(doc, DEC).kind, 'overwrite')
    assert.equal(monthOf(copyPrevious(doc, DEC), DEC).design.theme, 'minimal')
  })
})
