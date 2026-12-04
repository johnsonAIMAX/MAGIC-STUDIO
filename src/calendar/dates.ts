/*
 * Calendar date engine. Pure functions, no React, no dependencies.
 *
 * Dates are plain calendar components (year, month 1–12, day), never timestamps, so a date can not
 * shift when the timezone or daylight saving changes:
 * - arithmetic uses integers, or a UTC-only Date as a day counter (UTC has no offsets or gaps);
 * - the one place that looks at the clock (currentDate) reads the device's LOCAL components;
 * - date strings are never parsed ("2026-01-01" would be read as UTC midnight).
 *
 * The calendar is the Gregorian one for every supported year, and weeks run Monday to Sunday.
 */

export const MIN_YEAR = 1
export const MAX_YEAR = 9999

export type YearMonth = { year: number; /** 1 (January) … 12 (December) */ month: number }
export type CalendarDate = YearMonth & { day: number }
/** One square of the month grid. Days of the neighbouring months fill the first and last week. */
export type GridDay = CalendarDate & { inMonth: boolean }
/** Seven days, Monday first. */
export type Week = GridDay[]
export type MonthGrid = YearMonth & { weeks: Week[] }

/** 0 = Monday … 6 = Sunday. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6

function assertInteger(value: number, min: number, max: number, name: string) {
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new RangeError(`${name} must be an integer from ${min} to ${max}, got ${value}`)
  }
}

function assertYearMonth(year: number, month: number) {
  assertInteger(year, MIN_YEAR, MAX_YEAR, 'year')
  assertInteger(month, 1, 12, 'month')
}

export function isLeapYear(year: number): boolean {
  assertInteger(year, MIN_YEAR, MAX_YEAR, 'year')
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)
}

export function daysInMonth(year: number, month: number): number {
  assertYearMonth(year, month)
  if (month === 2) return isLeapYear(year) ? 29 : 28
  return month === 4 || month === 6 || month === 9 || month === 11 ? 30 : 31
}

/** Day of the week of a calendar date, Monday = 0. */
export function weekdayOf({ year, month, day }: CalendarDate): Weekday {
  assertInteger(day, 1, daysInMonth(year, month), 'day')
  const d = new Date(0)
  // setUTCFullYear, unlike the Date constructor, does not treat years 0–99 as 1900–1999.
  d.setUTCFullYear(year, month - 1, day)
  return ((d.getUTCDay() + 6) % 7) as Weekday
}

/** Moves forward (positive) or back (negative) by whole months, carrying across years. */
export function addMonths({ year, month }: YearMonth, delta: number): YearMonth {
  assertYearMonth(year, month)
  if (!Number.isInteger(delta)) throw new RangeError(`delta must be an integer, got ${delta}`)
  const index = year * 12 + (month - 1) + delta
  const result = { year: Math.floor(index / 12), month: (((index % 12) + 12) % 12) + 1 }
  assertYearMonth(result.year, result.month)
  return result
}

export const previousMonth = (ym: YearMonth): YearMonth => addMonths(ym, -1)
export const nextMonth = (ym: YearMonth): YearMonth => addMonths(ym, 1)

/** Number of week rows the month occupies in a Monday-first grid: 4, 5 or 6. */
export function weeksInMonth(year: number, month: number): 4 | 5 | 6 {
  const lead = weekdayOf({ year, month, day: 1 })
  return Math.ceil((lead + daysInMonth(year, month)) / 7) as 4 | 5 | 6
}

/**
 * The month as full Monday-to-Sunday weeks. Only as many rows as the month needs.
 * At the very ends of the supported range, neighbouring days fall in year 0 or 10000.
 */
export function monthGrid({ year, month }: YearMonth): MonthGrid {
  const lead = weekdayOf({ year, month, day: 1 })
  const length = daysInMonth(year, month)
  const rows = weeksInMonth(year, month)

  const cursor = new Date(0)
  cursor.setUTCFullYear(year, month - 1, 1 - lead)

  const weeks: Week[] = []
  for (let row = 0; row < rows; row++) {
    const week: Week = []
    for (let col = 0; col < 7; col++) {
      const n = row * 7 + col - lead + 1
      week.push({
        year: cursor.getUTCFullYear(),
        month: cursor.getUTCMonth() + 1,
        day: cursor.getUTCDate(),
        inMonth: n >= 1 && n <= length,
      })
      cursor.setUTCDate(cursor.getUTCDate() + 1)
    }
    weeks.push(week)
  }
  return { year, month, weeks }
}

/** Today according to the device's local calendar. Pass `now` to make it deterministic. */
export function currentDate(now: Date = new Date()): CalendarDate {
  if (Number.isNaN(now.getTime())) throw new RangeError('now is not a valid date')
  return { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() }
}

export function currentMonth(now: Date = new Date()): YearMonth {
  const { year, month } = currentDate(now)
  return { year, month }
}

/** "YYYY-MM": how months are keyed in calendar data and file names. */
export const monthKey = ({ year, month }: YearMonth) => `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}`

export function parseMonthKey(key: string): YearMonth {
  const [year, month] = key.split('-').map(Number)
  return { year, month }
}

/** The date before; throws before the first supported day. */
export function previousDay(date: CalendarDate): CalendarDate {
  weekdayOf(date)
  if (date.day > 1) return { year: date.year, month: date.month, day: date.day - 1 }
  const month = previousMonth(date)
  return { ...month, day: daysInMonth(month.year, month.month) }
}

/** "YYYY-MM-DD", the form a date field uses. */
export const isoDate = (date: CalendarDate) => `${monthKey(date)}-${String(date.day).padStart(2, '0')}`

/** Reads a date field's value by its digits (never through Date); null unless it names a real date. */
export function parseIsoDate(text: string): CalendarDate | null {
  const found = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text)
  if (!found) return null
  const [year, month, day] = found.slice(1).map(Number)
  const real = year >= MIN_YEAR && month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth(year, month)
  return real ? { year, month, day } : null
}

export const isSameMonth = (a: YearMonth, b: YearMonth) => a.year === b.year && a.month === b.month
export const isSameDate = (a: CalendarDate, b: CalendarDate) => isSameMonth(a, b) && a.day === b.day
