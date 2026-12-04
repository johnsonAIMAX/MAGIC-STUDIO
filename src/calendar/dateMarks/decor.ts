/*
 * All decorative date marks of a calendar: the rules, and each month's own adjustments. Pure and
 * immutable like ../model.ts, so every change can be a history snapshot, and functions return the
 * SAME object when nothing would change. Invalid input throws a RangeError.
 *
 * Rules belong to the whole calendar, because ranges and recurring rules cross months. What a single
 * month changes (its arrangement, rules it leaves out) is kept per month. Single dates that a
 * range or recurring rule skips are kept on the rule.
 *
 * A date's arrangement, in order of priority: its own, its month's, the calendar's, overlay.
 */
import { monthKey, parseMonthKey, weekdayOf, daysInMonth, type CalendarDate, type YearMonth } from '../dates.ts'
import { checkArrangement, checkId, checkMark, DEFAULT_ARRANGEMENT, fail, type Arrangement, type DateMark } from './mark.ts'
import { checkDate, checkSchedule, compareDates, isRecurring, occursOn, type Schedule } from './schedule.ts'

export type DateMarkRule = {
  id: string
  /** A disabled rule is kept but marks nothing. */
  enabled: boolean
  schedule: Schedule
  /** Everything the rule puts on each of its dates. */
  marks: DateMark[]
  /**
   * Dates a range or recurring rule skips, in order; absent when there are none. A date the schedule does not
   * currently reach is kept, so it still counts if the schedule is changed back.
   */
  excluded?: CalendarDate[]
}

export type MonthDecor = {
  arrangement?: Arrangement
  /** Dates with their own arrangement, keyed by day of month. */
  days?: Record<number, Arrangement>
  /** Rules left out of this month only, sorted. */
  hidden?: string[]
}

export type DecorDoc = {
  /** In the order they were added; this settles ties between marks on the same layer. */
  rules: DateMarkRule[]
  arrangement?: Arrangement
  /** Months with adjustments of their own, keyed "YYYY-MM". */
  months: Record<string, MonthDecor>
}

export const EMPTY_DECOR: DecorDoc = { rules: [], months: {} }

export const newRuleId = () => `rule-${crypto.randomUUID()}`
export const newMarkId = () => `mark-${crypto.randomUUID()}`

/** Equal values give equal text, whatever order their keys were written in. */
const canonical = (value: unknown) =>
  JSON.stringify(value, (_key, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v))
const same = (a: unknown, b: unknown) => a === b || canonical(a) === canonical(b)

export const isEmptyDecor = (decor: DecorDoc) => decor.rules.length === 0 && decor.arrangement === undefined && Object.keys(decor.months).length === 0
export const sameDecor = (a: DecorDoc, b: DecorDoc) => same(a, b)

// ---- Rules ----

export const ruleOf = (decor: DecorDoc, ruleId: string) => decor.rules.find((r) => r.id === ruleId)

function existing(decor: DecorDoc, ruleId: string): DateMarkRule {
  return ruleOf(decor, ruleId) ?? fail(`there is no rule ${ruleId}`)
}

/** Validates one rule. Mark ids must differ from each other and from those of `others`. */
function checkRule(input: DateMarkRule, others: DateMarkRule[]): DateMarkRule {
  if (typeof input !== 'object' || input === null) fail('rule must be an object')
  if (typeof input.enabled !== 'boolean') fail('enabled must be true or false')
  if (!Array.isArray(input.marks)) fail('marks must be a list')
  const marks = input.marks.map(checkMark)
  const taken = new Set(others.flatMap((r) => r.marks.map((m) => m.id)))
  for (const mark of marks) {
    if (taken.has(mark.id)) fail(`mark id ${mark.id} is already used`)
    taken.add(mark.id)
  }
  const schedule = checkSchedule(input.schedule)
  const excluded = checkExcluded(input.excluded)
  // Refused rather than dropped: turning a rule into a one-off must not silently forget its exceptions.
  if (excluded.length && schedule.type === 'date') fail('a rule for one date can not skip dates')
  const rule: DateMarkRule = { id: checkId(input.id, 'rule id'), enabled: input.enabled, schedule, marks }
  return excluded.length ? { ...rule, excluded } : rule
}

/** Real dates, returned sorted and without repeats. */
function checkExcluded(input: unknown): CalendarDate[] {
  if (input === undefined) return []
  if (!Array.isArray(input)) fail('excluded must be a list of dates')
  const dates = input.map((date: CalendarDate) => checkDate(date, 'excluded date')).sort(compareDates)
  return dates.filter((date, i) => i === 0 || compareDates(dates[i - 1], date) !== 0)
}

export function addRule(decor: DecorDoc, rule: DateMarkRule): DecorDoc {
  const checked = checkRule(rule, decor.rules)
  if (ruleOf(decor, checked.id)) fail(`rule id ${checked.id} is already used`)
  return { ...decor, rules: [...decor.rules, checked] }
}

/** Changes one rule. Its id stays, and every other rule is left exactly as it was. */
export function updateRule(decor: DecorDoc, ruleId: string, changes: Partial<Omit<DateMarkRule, 'id'>>): DecorDoc {
  const rule = existing(decor, ruleId)
  const next = checkRule(
    { ...rule, ...changes, id: ruleId },
    decor.rules.filter((r) => r !== rule),
  )
  return same(rule, next) ? decor : { ...decor, rules: decor.rules.map((r) => (r === rule ? next : r)) }
}

export const setRuleEnabled = (decor: DecorDoc, ruleId: string, enabled: boolean) => updateRule(decor, ruleId, { enabled })

// ---- Periods and exceptions ----

function recurring(decor: DecorDoc, ruleId: string) {
  const rule = existing(decor, ruleId)
  const { schedule } = rule
  return isRecurring(schedule) ? { rule, schedule } : fail(`rule ${ruleId} is not a weekly or monthly rule`)
}

/**
 * Makes `end` the last date a recurring rule applies to; null leaves it running. The rule, its marks,
 * its skipped dates and every month's settings stay, so earlier dates read as before.
 */
export function setRuleEnd(decor: DecorDoc, ruleId: string, end: CalendarDate | null): DecorDoc {
  const { end: _old, ...schedule } = recurring(decor, ruleId).schedule
  return updateRule(decor, ruleId, { schedule: end ? { ...schedule, end } : schedule })
}

export const isDateExcluded = (rule: DateMarkRule, date: CalendarDate) => rule.excluded?.some((d) => compareDates(d, date) === 0) ?? false

/** Makes one range or recurring rule skip a date (or stop skipping it). Nothing else on the date changes. */
export function setDateExcluded(decor: DecorDoc, ruleId: string, date: CalendarDate, excluded: boolean): DecorDoc {
  const rule = existing(decor, ruleId)
  if (rule.schedule.type === 'date') fail(`rule ${ruleId} covers one date only`)
  const checked = checkDate(date, 'excluded date')
  const others = (rule.excluded ?? []).filter((d) => compareDates(d, checked) !== 0)
  return updateRule(decor, ruleId, { excluded: excluded ? [...others, checked] : others })
}

/** Whether a rule's schedule reaches a date and the date is not skipped. */
export const ruleOccursOn = (rule: DateMarkRule, date: CalendarDate) => occursOn(rule.schedule, date) && !isDateExcluded(rule, date)

export function removeRule(decor: DecorDoc, ruleId: string): DecorDoc {
  if (!ruleOf(decor, ruleId)) return decor
  let months = decor.months
  for (const key of Object.keys(months)) {
    const { hidden } = months[key]
    if (hidden?.includes(ruleId)) months = withMonth(months, key, { ...months[key], hidden: hidden.filter((id) => id !== ruleId) })
  }
  return { ...decor, rules: decor.rules.filter((r) => r.id !== ruleId), months }
}

// ---- Marks within a rule ----

export function addMark(decor: DecorDoc, ruleId: string, mark: DateMark): DecorDoc {
  return updateRule(decor, ruleId, { marks: [...existing(decor, ruleId).marks, mark] })
}

export function updateMark(decor: DecorDoc, ruleId: string, markId: string, changes: Partial<Omit<DateMark, 'id'>>): DecorDoc {
  const { marks } = existing(decor, ruleId)
  if (!marks.some((m) => m.id === markId)) fail(`rule ${ruleId} has no mark ${markId}`)
  return updateRule(decor, ruleId, { marks: marks.map((m) => (m.id === markId ? { ...m, ...changes, id: markId } : m)) })
}

export function removeMark(decor: DecorDoc, ruleId: string, markId: string): DecorDoc {
  const { marks } = existing(decor, ruleId)
  return marks.some((m) => m.id === markId) ? updateRule(decor, ruleId, { marks: marks.filter((m) => m.id !== markId) }) : decor
}

// ---- Arrangements and monthly adjustments ----

/** Stores a month's adjustments, dropping whatever is empty so that undone changes leave no trace. */
function withMonth(months: Record<string, MonthDecor>, key: string, month: MonthDecor): Record<string, MonthDecor> {
  const kept: MonthDecor = {}
  if (month.arrangement) kept.arrangement = month.arrangement
  if (month.days && Object.keys(month.days).length) kept.days = month.days
  if (month.hidden?.length) kept.hidden = month.hidden
  const { [key]: _old, ...rest } = months
  return Object.keys(kept).length ? { ...rest, [key]: kept } : rest
}

function editMonth(decor: DecorDoc, ym: YearMonth, change: (month: MonthDecor) => MonthDecor): DecorDoc {
  daysInMonth(ym.year, ym.month) // rejects months that do not exist
  const key = monthKey(ym)
  const months = withMonth(decor.months, key, change(decor.months[key] ?? {}))
  return same(decor.months, months) ? decor : { ...decor, months }
}

/** The calendar-wide arrangement; null = back to the default. */
export function setArrangement(decor: DecorDoc, arrangement: Arrangement | null): DecorDoc {
  const { arrangement: old, ...rest } = decor
  const next: DecorDoc = arrangement ? { ...rest, arrangement: checkArrangement(arrangement) } : rest
  return same(old, next.arrangement) ? decor : next
}

/** One month's arrangement; null = follow the calendar's. */
export function setMonthArrangement(decor: DecorDoc, ym: YearMonth, arrangement: Arrangement | null): DecorDoc {
  return editMonth(decor, ym, (m) => ({ ...m, arrangement: arrangement ? checkArrangement(arrangement) : undefined }))
}

/** One date's arrangement; null = follow its month's. */
export function setDayArrangement(decor: DecorDoc, date: CalendarDate, arrangement: Arrangement | null): DecorDoc {
  weekdayOf(date) // rejects dates that do not exist
  return editMonth(decor, date, (m) => {
    const days = { ...m.days }
    if (arrangement) days[date.day] = checkArrangement(arrangement)
    else delete days[date.day]
    return { ...m, days }
  })
}

/** Leaves a rule out of one month (or brings it back) without changing the rule. */
export function setRuleHidden(decor: DecorDoc, ym: YearMonth, ruleId: string, hidden: boolean): DecorDoc {
  existing(decor, ruleId)
  return editMonth(decor, ym, (m) => {
    const others = (m.hidden ?? []).filter((id) => id !== ruleId)
    return { ...m, hidden: hidden ? [...others, ruleId].sort() : others }
  })
}

export const isRuleHidden = (decor: DecorDoc, ym: YearMonth, ruleId: string) => decor.months[monthKey(ym)]?.hidden?.includes(ruleId) ?? false

export function arrangementOn(decor: DecorDoc, date: CalendarDate): Arrangement {
  weekdayOf(date)
  const month = decor.months[monthKey(date)]
  return month?.days?.[date.day] ?? month?.arrangement ?? decor.arrangement ?? DEFAULT_ARRANGEMENT
}

// ---- What a date shows ----

export type PlacedMark = { ruleId: string; mark: DateMark }

export type DateDecoration = {
  /** Visible marks of the rules that apply, bottom layer first. */
  marks: PlacedMark[]
  arrangement: Arrangement
  /** The leading mark in the primary-and-secondary arrangement; otherwise null. */
  primary: PlacedMark | null
}

/** The mark chosen to lead, or the date's own copy of it. */
function leaderOf(marks: PlacedMark[], id: string | null) {
  return id === null ? undefined : (marks.find((p) => p.mark.id === id) ?? marks.find((p) => p.mark.source?.mark === id))
}

export function decorationOn(decor: DecorDoc, date: CalendarDate): DateDecoration {
  const arrangement = arrangementOn(decor, date)
  const marks = decor.rules
    .filter((rule) => rule.enabled && !isRuleHidden(decor, date, rule.id) && ruleOccursOn(rule, date))
    .flatMap((rule) => rule.marks.filter((m) => m.visible).map((mark) => ({ ruleId: rule.id, mark })))
    // A stable sort: equal layers keep rule order, then the order within the rule.
    .sort((a, b) => a.mark.layer - b.mark.layer)
  const primary = arrangement.mode === 'primary-secondary' ? (leaderOf(marks, arrangement.primaryMarkId) ?? marks.at(-1) ?? null) : null
  return { marks, arrangement, primary }
}

/** The month all the dates fall in, or null when there is not exactly one. */
function onlyMonth(dates: CalendarDate[]): YearMonth | null {
  const keys = new Set(dates.map(monthKey))
  return keys.size === 1 ? parseMonthKey([...keys][0]) : null
}

/**
 * The single month where two snapshots differ, if there is one: a month's own adjustments, a one-date
 * rule, or the dates a rule skips. Changes that reach many months give null.
 */
export function changedDecorMonth(a: DecorDoc, b: DecorDoc): YearMonth | null {
  for (const key of new Set([...Object.keys(a.months), ...Object.keys(b.months)])) {
    // A removed rule also leaves every month's hidden list; that is not a change to the month itself.
    if (same(a.rules, b.rules) && !same(a.months[key], b.months[key])) return parseMonthKey(key)
  }
  for (const id of new Set([...a.rules, ...b.rules].map((r) => r.id))) {
    const before = ruleOf(a, id)
    const after = ruleOf(b, id)
    if (same(before, after)) continue
    if (before && after && same({ ...before, excluded: undefined }, { ...after, excluded: undefined })) {
      const added = (after.excluded ?? []).filter((d) => !isDateExcluded(before, d))
      const removed = (before.excluded ?? []).filter((d) => !isDateExcluded(after, d))
      return onlyMonth([...added, ...removed])
    }
    const { schedule } = (after ?? before)!
    return schedule.type === 'date' ? onlyMonth([schedule.date]) : null
  }
  return null
}
