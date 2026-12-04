import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { describe, test } from 'node:test'
import {
  addMonths,
  currentDate,
  currentMonth,
  daysInMonth,
  isLeapYear,
  isSameDate,
  isSameMonth,
  MAX_YEAR,
  MIN_YEAR,
  monthGrid,
  nextMonth,
  previousMonth,
  weekdayOf,
  weeksInMonth,
} from '../../src/calendar/dates.ts'

const MON = 0
const TUE = 1
const SAT = 5
const SUN = 6

/** "d" for days of the month, "(d)" for neighbouring days. */
const rows = (year: number, month: number) =>
  monthGrid({ year, month }).weeks.map((w) => w.map((d) => (d.inMonth ? `${d.day}` : `(${d.day})`)).join(' '))

describe('leap years', () => {
  test('1900, 2000, 2028 and 2100', () => {
    assert.equal(isLeapYear(1900), false) // century not divisible by 400
    assert.equal(isLeapYear(2000), true) // divisible by 400
    assert.equal(isLeapYear(2028), true)
    assert.equal(isLeapYear(2100), false)
    assert.equal(daysInMonth(1900, 2), 28)
    assert.equal(daysInMonth(2000, 2), 29)
    assert.equal(daysInMonth(2028, 2), 29)
    assert.equal(daysInMonth(2100, 2), 28)
  })

  test('ordinary years', () => {
    assert.equal(isLeapYear(2024), true)
    assert.equal(isLeapYear(2026), false)
    assert.equal(isLeapYear(2400), true)
  })
})

describe('days in a month', () => {
  test('a common year and a leap year', () => {
    const months = Array.from({ length: 12 }, (_, i) => i + 1)
    assert.deepEqual(months.map((m) => daysInMonth(2026, m)), [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31])
    assert.deepEqual(months.map((m) => daysInMonth(2028, m)), [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31])
  })

  test('rejects values that are not real months or years', () => {
    for (const [y, m] of [[2026, 0], [2026, 13], [2026, 1.5], [0, 1], [10000, 1], [2026.5, 1], [Number.NaN, 1]]) {
      assert.throws(() => daysInMonth(y, m), RangeError, `${y}-${m}`)
    }
  })
})

describe('weekdays (Monday = 0)', () => {
  test('known dates', () => {
    assert.equal(weekdayOf({ year: 1900, month: 1, day: 1 }), MON)
    assert.equal(weekdayOf({ year: 2000, month: 1, day: 1 }), SAT)
    assert.equal(weekdayOf({ year: 2000, month: 2, day: 29 }), TUE)
    assert.equal(weekdayOf({ year: 2026, month: 11, day: 30 }), MON)
    assert.equal(weekdayOf({ year: 2026, month: 11, day: 1 }), SUN)
    assert.equal(weekdayOf({ year: 2028, month: 2, day: 29 }), TUE)
    assert.equal(weekdayOf({ year: 2100, month: 3, day: 1 }), MON)
  })

  test('years below 100 are not read as 19xx', () => {
    assert.equal(weekdayOf({ year: 1, month: 1, day: 1 }), MON)
  })

  test('rejects days that do not exist', () => {
    assert.throws(() => weekdayOf({ year: 2026, month: 2, day: 29 }), RangeError)
    assert.throws(() => weekdayOf({ year: 2100, month: 2, day: 29 }), RangeError)
    assert.throws(() => weekdayOf({ year: 2026, month: 4, day: 31 }), RangeError)
    assert.throws(() => weekdayOf({ year: 2026, month: 4, day: 0 }), RangeError)
  })
})

describe('Monday-first month grid', () => {
  test('4 rows: February 2021 starts on Monday and has 28 days', () => {
    assert.equal(weeksInMonth(2021, 2), 4)
    assert.deepEqual(rows(2021, 2), ['1 2 3 4 5 6 7', '8 9 10 11 12 13 14', '15 16 17 18 19 20 21', '22 23 24 25 26 27 28'])
  })

  test('5 rows: December 2026 starts on Tuesday', () => {
    assert.equal(weeksInMonth(2026, 12), 5)
    assert.deepEqual(rows(2026, 12), [
      '(30) 1 2 3 4 5 6',
      '7 8 9 10 11 12 13',
      '14 15 16 17 18 19 20',
      '21 22 23 24 25 26 27',
      '28 29 30 31 (1) (2) (3)',
    ])
  })

  test('6 rows: November 2026 starts on Sunday', () => {
    assert.equal(weeksInMonth(2026, 11), 6)
    const grid = rows(2026, 11)
    assert.equal(grid.length, 6)
    assert.equal(grid[0], '(26) (27) (28) (29) (30) (31) 1')
    assert.equal(grid[5], '30 (1) (2) (3) (4) (5) (6)')
  })

  test('6 rows: August 2026 starts on Saturday and has 31 days', () => {
    assert.equal(weeksInMonth(2026, 8), 6)
  })

  test('February of a leap year', () => {
    assert.deepEqual(rows(2028, 2).at(-1), '28 29 (1) (2) (3) (4) (5)')
    assert.equal(weeksInMonth(2028, 2), 5)
  })

  test('neighbouring days carry the right month and year', () => {
    const first = monthGrid({ year: 2027, month: 1 }).weeks[0][0]
    assert.deepEqual(first, { year: 2026, month: 12, day: 28, inMonth: false })
    const last = monthGrid({ year: 2026, month: 12 }).weeks.at(-1)!.at(-1)
    assert.deepEqual(last, { year: 2027, month: 1, day: 3, inMonth: false })
  })

  test('every month from 1900 to 2100: structure, order and weekdays agree', () => {
    const seen = new Set<number>()
    for (let year = 1900; year <= 2100; year++) {
      for (let month = 1; month <= 12; month++) {
        const { weeks } = monthGrid({ year, month })
        const label = `${year}-${month}`
        seen.add(weeks.length)
        assert.equal(weeks.length, weeksInMonth(year, month), label)
        const cells = weeks.flat()
        assert.ok(weeks.every((w) => w.length === 7), label)
        // Column index is the weekday, Monday first.
        cells.forEach((c, i) => assert.equal(weekdayOf(c), i % 7, label))
        // The month's own days appear once each, in order.
        assert.deepEqual(cells.filter((c) => c.inMonth).map((c) => c.day), Array.from({ length: daysInMonth(year, month) }, (_, i) => i + 1), label)
        // No wholly empty week, and cells are consecutive days.
        assert.ok(weeks.every((w) => w.some((c) => c.inMonth)), label)
        for (let i = 1; i < cells.length; i++) {
          const a = cells[i - 1]
          const next = a.day < daysInMonth(a.year, a.month) ? { ...a, day: a.day + 1 } : { ...nextMonth(a), day: 1 }
          assert.ok(isSameDate(cells[i], next), `${label} cell ${i}`)
        }
      }
    }
    assert.deepEqual([...seen].sort(), [4, 5, 6])
  })

  test('is deterministic and returns fresh objects', () => {
    const a = monthGrid({ year: 2026, month: 11 })
    const b = monthGrid({ year: 2026, month: 11 })
    assert.deepEqual(a, b)
    assert.notEqual(a.weeks[0][0], b.weeks[0][0])
  })

  test('works at both ends of the supported years', () => {
    assert.equal(monthGrid({ year: MIN_YEAR, month: 1 }).weeks[0][0].day, 1)
    assert.equal(monthGrid({ year: MAX_YEAR, month: 12 }).weeks.flat().filter((c) => c.inMonth).length, 31)
  })
})

describe('previous and next month', () => {
  test('December to January', () => {
    assert.deepEqual(nextMonth({ year: 2026, month: 12 }), { year: 2027, month: 1 })
  })

  test('January to December', () => {
    assert.deepEqual(previousMonth({ year: 2027, month: 1 }), { year: 2026, month: 12 })
  })

  test('within a year, and over several years', () => {
    assert.deepEqual(nextMonth({ year: 2026, month: 6 }), { year: 2026, month: 7 })
    assert.deepEqual(previousMonth({ year: 2026, month: 6 }), { year: 2026, month: 5 })
    assert.deepEqual(addMonths({ year: 2026, month: 11 }, 14), { year: 2028, month: 1 })
    assert.deepEqual(addMonths({ year: 2026, month: 2 }, -26), { year: 2023, month: 12 })
    assert.deepEqual(addMonths({ year: 2026, month: 2 }, 0), { year: 2026, month: 2 })
  })

  test('stepping forward then back returns to the start', () => {
    let ym = { year: 1999, month: 7 }
    for (let i = 0; i < 40; i++) ym = nextMonth(ym)
    for (let i = 0; i < 40; i++) ym = previousMonth(ym)
    assert.ok(isSameMonth(ym, { year: 1999, month: 7 }))
  })

  test('does not change its input and rejects leaving the range', () => {
    const input = Object.freeze({ year: 2026, month: 12 })
    nextMonth(input)
    assert.deepEqual(input, { year: 2026, month: 12 })
    assert.throws(() => previousMonth({ year: MIN_YEAR, month: 1 }), RangeError)
    assert.throws(() => nextMonth({ year: MAX_YEAR, month: 12 }), RangeError)
    assert.throws(() => addMonths({ year: 2026, month: 1 }, 0.5), RangeError)
  })
})

describe('today', () => {
  test('uses local components around midnight and New Year', () => {
    assert.deepEqual(currentDate(new Date(2026, 11, 31, 23, 59, 59, 999)), { year: 2026, month: 12, day: 31 })
    assert.deepEqual(currentDate(new Date(2027, 0, 1, 0, 0, 0, 0)), { year: 2027, month: 1, day: 1 })
    assert.deepEqual(currentMonth(new Date(2028, 1, 29, 12)), { year: 2028, month: 2 })
  })

  test('rejects an invalid clock value', () => {
    assert.throws(() => currentDate(new Date(Number.NaN)), RangeError)
  })
})

describe('timezone safety', () => {
  // Each zone runs in its own process, because the timezone is fixed when Node starts.
  const engine = new URL('../../src/calendar/dates.ts', import.meta.url).href
  const script = `
    const d = await import(${JSON.stringify(engine)})
    const months = [[2011,12],[2026,3],[2026,11],[2026,12],[2027,1],[2028,2],[2100,2]]
    console.log(JSON.stringify({
      offset: new Date(Date.UTC(2026, 0, 15)).getTimezoneOffset(),
      grids: months.map(([year, month]) => d.monthGrid({ year, month })),
      weekdays: months.map(([year, month]) => d.weekdayOf({ year, month, day: 1 })),
      todayAtInstant: d.currentDate(new Date('2026-12-31T16:30:00Z')),
    }))`
  const inZone = (TZ: string) =>
    JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', script], { env: { ...process.env, TZ }, encoding: 'utf8' }))

  const zones = {
    UTC: 0,
    'Asia/Taipei': -480,
    'Pacific/Kiritimati': -840, // UTC+14
    'Pacific/Pago_Pago': 660, // UTC−11
    'America/Havana': 300, // daylight saving changes at midnight
    'Pacific/Apia': -780, // UTC+13; skipped 30 December 2011 entirely
  }

  test('grids and weekdays are identical in every timezone', () => {
    const reference = inZone('UTC')
    for (const [zone, offset] of Object.entries(zones)) {
      const result = inZone(zone)
      assert.equal(result.offset, offset, `timezone ${zone} was not applied`)
      assert.deepEqual(result.grids, reference.grids, zone)
      assert.deepEqual(result.weekdays, reference.weekdays, zone)
    }
    // The calendar still shows 30 December 2011, although Samoa's clocks skipped it.
    assert.ok(reference.grids[0].weeks.flat().some((c: { inMonth: boolean; day: number }) => c.inMonth && c.day === 30))
  })

  test('"today" follows the local calendar, not UTC', () => {
    assert.deepEqual(inZone('UTC').todayAtInstant, { year: 2026, month: 12, day: 31 })
    assert.deepEqual(inZone('Asia/Taipei').todayAtInstant, { year: 2027, month: 1, day: 1 })
    assert.deepEqual(inZone('Pacific/Pago_Pago').todayAtInstant, { year: 2026, month: 12, day: 31 })
  })
})
