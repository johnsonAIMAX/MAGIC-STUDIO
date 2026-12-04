/*
 * Calendar contents: day statuses, weekly closing days, announcement and design, per month, plus the
 * decorative date marks (./dateMarks/). Pure and immutable, so every change can be a history snapshot.
 * Functions return the SAME object when nothing would change.
 *
 * Business status and decoration are separate data: neither ever changes the other.
 *
 * A day's status, in order of priority:
 *   1. its own mark;
 *   2. 公休 if its weekday is one of that month's weekly closing days;
 *   3. 營業 (the default).
 */
import { daysInMonth, MIN_YEAR, monthKey, parseMonthKey, previousMonth, weekdayOf, type CalendarDate, type Weekday, type YearMonth } from './dates.ts'
import { changedDecorMonth, decorationOn, EMPTY_DECOR, isEmptyDecor, sameDecor, type DateDecoration, type DecorDoc } from './dateMarks/decor.ts'
import { DEFAULT_THEME, type Design, type ThemeId } from './themes/theme.ts'

export type Status = 'open' | 'full' | 'closed'
export const STATUS_LABEL: Record<Status, string> = { open: '營業', full: '額滿', closed: '公休' }

export type MonthDoc = {
  /** Days with their own mark, keyed by day of month. */
  marks: Record<number, Status>
  /** Weekly closing days of this month, sorted; Monday = 0. */
  weeklyClosed: Weekday[]
  /** Free text shown with the month. Never shortened automatically. */
  announcement: string
  /** Poster theme and artwork. */
  design: Design
}

/** The longest announcement the poster layouts are designed for. Longer text is kept and warned about. */
export const ANNOUNCEMENT_LIMIT = 80

export type CalendarDoc = {
  /** Every edited month, keyed "YYYY-MM". */
  months: Record<string, MonthDoc>
  /** Decorative date marks; absent while there are none. Read with decorOf, change with editDecor. */
  decor?: DecorDoc
}

export { monthKey, parseMonthKey }

export const EMPTY_DOC: CalendarDoc = { months: {} }
const EMPTY_MONTH: MonthDoc = { marks: {}, weeklyClosed: [], announcement: '', design: { theme: DEFAULT_THEME, artwork: {} } }

export const monthOf = (doc: CalendarDoc, ym: YearMonth): MonthDoc => doc.months[monthKey(ym)] ?? EMPTY_MONTH

const baseStatus = (m: MonthDoc, date: CalendarDate): Status => (m.weeklyClosed.includes(weekdayOf(date)) ? 'closed' : 'open')

export function statusOf(doc: CalendarDoc, date: CalendarDate): Status {
  const m = monthOf(doc, date)
  return m.marks[date.day] ?? baseStatus(m, date)
}

const withMonth = (doc: CalendarDoc, ym: YearMonth, month: MonthDoc): CalendarDoc => ({ ...doc, months: { ...doc.months, [monthKey(ym)]: month } })

/** Gives the listed days a status. Days that already show it are left alone. */
export function setStatus(doc: CalendarDoc, ym: YearMonth, days: number[], status: Status): CalendarDoc {
  const month = monthOf(doc, ym)
  const marks = { ...month.marks }
  let changed = false
  for (const day of days) {
    const date = { ...ym, day }
    const base = baseStatus(month, date) // also rejects days that do not exist
    if ((month.marks[day] ?? base) === status) continue
    // 營業 on an ordinary day is the default, so it needs no mark.
    if (status === 'open' && base === 'open') delete marks[day]
    else marks[day] = status
    changed = true
  }
  return changed ? withMonth(doc, ym, { ...month, marks }) : doc
}

/** Turns a weekly closing day on or off for one month. Days with their own mark keep it. */
export function toggleWeekly(doc: CalendarDoc, ym: YearMonth, weekday: Weekday): CalendarDoc {
  const month = monthOf(doc, ym)
  const weeklyClosed = month.weeklyClosed.includes(weekday)
    ? month.weeklyClosed.filter((d) => d !== weekday)
    : [...month.weeklyClosed, weekday].sort((a, b) => a - b)
  return withMonth(doc, ym, { ...month, weeklyClosed })
}

export function setAnnouncement(doc: CalendarDoc, ym: YearMonth, text: string): CalendarDoc {
  const month = monthOf(doc, ym)
  const announcement = text.replace(/\r\n?/g, '\n')
  return announcement === month.announcement ? doc : withMonth(doc, ym, { ...month, announcement })
}

export function setTheme(doc: CalendarDoc, ym: YearMonth, theme: ThemeId): CalendarDoc {
  const month = monthOf(doc, ym)
  return theme === month.design.theme ? doc : withMonth(doc, ym, { ...month, design: { ...month.design, theme } })
}

const characters = new Intl.Segmenter('zh-Hant', { granularity: 'grapheme' })

/** Characters as a reader counts them (an emoji is one); line breaks are not counted. */
export const announcementLength = (text: string) => [...characters.segment(text.replace(/[\r\n]/g, ''))].length

/** Everything about a month that carries over to the next one: all of it except the day marks. */
function settingsOf(month: MonthDoc) {
  const { marks: _marks, ...settings } = month
  return settings
}

export type CopyPlan =
  /** The previous month has not been edited since the page was loaded (or does not exist). */
  | { kind: 'unavailable'; from: YearMonth | null }
  /** Both months already have the same settings. */
  | { kind: 'same'; from: YearMonth }
  /** This month still has default settings, so nothing is lost. */
  | { kind: 'ready'; from: YearMonth }
  /** This month's own settings would be replaced: ask first. */
  | { kind: 'overwrite'; from: YearMonth }

/** What copying the immediately previous calendar month into `ym` would do. */
export function copyPlan(doc: CalendarDoc, ym: YearMonth): CopyPlan {
  if (ym.year === MIN_YEAR && ym.month === 1) return { kind: 'unavailable', from: null }
  const from = previousMonth(ym)
  const source = doc.months[monthKey(from)]
  if (!source) return { kind: 'unavailable', from }
  const mine = JSON.stringify(settingsOf(monthOf(doc, ym)))
  if (mine === JSON.stringify(settingsOf(source))) return { kind: 'same', from }
  return { kind: mine === JSON.stringify(settingsOf(EMPTY_MONTH)) ? 'ready' : 'overwrite', from }
}

/** Replaces this month's settings with the previous month's. This month's day marks stay. */
export function copyPrevious(doc: CalendarDoc, ym: YearMonth): CalendarDoc {
  const plan = copyPlan(doc, ym)
  if (plan.kind !== 'ready' && plan.kind !== 'overwrite') return doc
  return withMonth(doc, ym, { marks: monthOf(doc, ym).marks, ...settingsOf(monthOf(doc, plan.from)) })
}

/** The consecutive days from one end to the other, in either order. */
export function dayRange(a: number, b: number): number[] {
  const from = Math.min(a, b)
  return Array.from({ length: Math.abs(a - b) + 1 }, (_, i) => from + i)
}

export function countStatuses(doc: CalendarDoc, ym: YearMonth): Record<Status, number> {
  const counts = { open: 0, full: 0, closed: 0 }
  for (let day = 1; day <= daysInMonth(ym.year, ym.month); day++) counts[statusOf(doc, { ...ym, day })]++
  return counts
}

export const decorOf = (doc: CalendarDoc): DecorDoc => doc.decor ?? EMPTY_DECOR

/**
 * Applies a change from ./dateMarks/decor.ts, e.g. editDecor(doc, (d) => addRule(d, rule)). Months and
 * their business statuses are not touched.
 */
export function editDecor(doc: CalendarDoc, change: (decor: DecorDoc) => DecorDoc): CalendarDoc {
  const before = decorOf(doc)
  const after = change(before)
  if (after === before) return doc
  if (!isEmptyDecor(after)) return { ...doc, decor: after }
  const { decor: _decor, ...rest } = doc
  return rest
}

/** The decorative marks a date shows and how they are arranged. */
export const decorationFor = (doc: CalendarDoc, date: CalendarDate): DateDecoration => decorationOn(decorOf(doc), date)

export const hasContent = (doc: CalendarDoc) =>
  !isEmptyDecor(decorOf(doc)) ||
  Object.values(doc.months).some((m) => Object.keys(m.marks).length > 0 || JSON.stringify(settingsOf(m)) !== JSON.stringify(settingsOf(EMPTY_MONTH)))

function changedMonthContent(a: CalendarDoc, b: CalendarDoc): YearMonth | null {
  const keys = new Set([...Object.keys(a.months), ...Object.keys(b.months)])
  for (const key of keys) {
    if (JSON.stringify(a.months[key] ?? EMPTY_MONTH) !== JSON.stringify(b.months[key] ?? EMPTY_MONTH)) return parseMonthKey(key)
  }
  return null
}

/**
 * The month that differs between two snapshots (used to show where an undo or redo happened). Null
 * when nothing differs, or when a decoration change reaches more than one month.
 */
export const changedMonth = (a: CalendarDoc, b: CalendarDoc): YearMonth | null => changedMonthContent(a, b) ?? changedDecorMonth(decorOf(a), decorOf(b))

/** True when nothing reads differently, so that typing and then erasing leaves no undo step. */
export const sameContent = (a: CalendarDoc, b: CalendarDoc) => a === b || (changedMonthContent(a, b) === null && sameDecor(decorOf(a), decorOf(b)))
