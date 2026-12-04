/*
 * What the date mark editor does, in terms of ./decor.ts. Each function is one thing the user asks
 * for, so each is one undo step. Pure: ids for new rules and marks are handed in.
 *
 * "A date's own marks" live in rules for that date alone. Anything else a date shows comes from a
 * rule that also covers other dates; changing it for one date means giving that date its own copy.
 */
import { monthKey, previousDay, weekdayOf, type CalendarDate } from '../dates.ts'
import {
  addMark,
  addRule,
  isDateExcluded,
  isRuleHidden,
  removeMark,
  removeRule,
  ruleOccursOn,
  ruleOf,
  setDateExcluded,
  updateMark,
  updateRule,
  type DateMarkRule,
  type DecorDoc,
  type MonthDecor,
} from './decor.ts'
import { createMark, fail, MAX_LAYER, type Arrangement, type DateMark } from './mark.ts'
import { checkSchedule, compareDates, occursOn, type Schedule } from './schedule.ts'

export type Ids = { rule: () => string; mark: () => string }

export type DateEntry = { rule: DateMarkRule; mark: DateMark }

/** Ids that come out the same every time for one seed, so a change using them can be run again. */
export function seededIds(seed: string): Ids {
  let rules = 0
  let marks = 0
  return { rule: () => `rule-${seed}-${rules++}`, mark: () => `mark-${seed}-${marks++}` }
}

/** Every mark on a date, hidden ones included, bottom layer first (the order decorationOn draws). */
export function marksOnDate(decor: DecorDoc, date: CalendarDate): DateEntry[] {
  return decor.rules
    .filter((rule) => rule.enabled && !isRuleHidden(decor, date, rule.id) && ruleOccursOn(rule, date))
    .flatMap((rule) => rule.marks.map((mark) => ({ rule, mark })))
    .sort((a, b) => a.mark.layer - b.mark.layer)
}

/** True if the rule covers this date and no other. */
export const isDateOnly = (rule: DateMarkRule) => rule.schedule.type === 'date'

/** Rules that would mark a date but currently do not, and why. */
export type Silence = 'skipped' | 'hidden-month' | 'disabled'

export function silencedOn(decor: DecorDoc, date: CalendarDate): { rule: DateMarkRule; reason: Silence }[] {
  const why = (rule: DateMarkRule): Silence | null => {
    if (!ruleOccursOn(rule, date)) return 'skipped'
    if (isRuleHidden(decor, date, rule.id)) return 'hidden-month'
    return rule.enabled ? null : 'disabled'
  }
  return decor.rules
    .filter((rule) => occursOn(rule.schedule, date))
    .flatMap((rule) => {
      const reason = why(rule)
      return reason ? [{ rule, reason }] : []
    })
}

/** A new mark as the editor places it: centred, filling the cell's free area, above what is there. */
export function newMarkFor(decor: DecorDoc, date: CalendarDate, id: string, content: Pick<Partial<DateMark>, 'asset' | 'label'>): DateMark {
  const top = marksOnDate(decor, date).at(-1)?.mark.layer
  return createMark(id, { ...content, size: { width: 0.9, height: 0.9 }, layer: top === undefined ? 0 : Math.min(MAX_LAYER, top + 1) })
}

/** Adds a mark to one date only, joining the date's own rule or starting one. */
export function addMarkOnDate(decor: DecorDoc, date: CalendarDate, mark: DateMark, newRuleId: string): DecorDoc {
  weekdayOf(date)
  const own = decor.rules.find((r) => isDateOnly(r) && r.enabled && !isRuleHidden(decor, date, r.id) && occursOn(r.schedule, date))
  return own ? addMark(decor, own.id, mark) : addRule(decor, { id: newRuleId, enabled: true, schedule: { type: 'date', date }, marks: [mark] })
}

/** Removes a mark; a one-date rule left with nothing goes with it. */
export function discardMark(decor: DecorDoc, ruleId: string, markId: string): DecorDoc {
  const next = removeMark(decor, ruleId, markId)
  const rule = ruleOf(next, ruleId)
  return rule && isDateOnly(rule) && rule.marks.length === 0 ? removeRule(next, ruleId) : next
}

const insertAfter = (decor: DecorDoc, afterId: string, rule: DateMarkRule): DecorDoc => {
  const added = addRule(decor, rule) // validates
  const checked = added.rules.at(-1)!
  const rules = [...decor.rules]
  rules.splice(rules.findIndex((r) => r.id === afterId) + 1, 0, checked)
  return { ...added, rules }
}

const renamed = (arrangement: Arrangement, ids: ReadonlyMap<string, string>): Arrangement | null => {
  if (arrangement.mode !== 'primary-secondary' || !arrangement.primaryMarkId) return null
  const next = ids.get(arrangement.primaryMarkId)
  return next ? { ...arrangement, primaryMarkId: next } : null
}

export type Customized = {
  decor: DecorDoc
  /** The id each copied mark now has on this date, keyed by the original's. */
  copies: Map<string, string>
}

/**
 * Gives one date its own copy of what a shared rule puts there, and makes the rule skip that date.
 * The date looks the same afterwards; every other date, and the rule's own marks, are untouched.
 */
export function customizeDate(decor: DecorDoc, date: CalendarDate, ruleIds: string[], ids: Ids): Customized {
  const copies = new Map<string, string>()
  let next = decor
  for (const ruleId of ruleIds) {
    const rule = ruleOf(next, ruleId) ?? fail(`there is no rule ${ruleId}`)
    if (isDateOnly(rule) || !ruleOccursOn(rule, date)) fail(`rule ${ruleId} has nothing shared on this date`)
    const marks = rule.marks.map((mark) => {
      const id = ids.mark()
      copies.set(mark.id, id)
      return { ...mark, id, source: { rule: ruleId, mark: mark.id } }
    })
    next = setDateExcluded(next, ruleId, date, true)
    // Placed beside its source, so marks on equal layers keep their order.
    if (marks.length) next = insertAfter(next, ruleId, { id: ids.rule(), enabled: true, schedule: { type: 'date', date }, marks })
  }
  // Arrangement settings stay as they are: a copy leads wherever its original was chosen to.
  return { decor: next, copies }
}

/** The one-date rules holding marks of a date. */
const dateRules = (decor: DecorDoc, date: CalendarDate) => decor.rules.filter((r) => isDateOnly(r) && occursOn(r.schedule, date))

/**
 * Rules this date has its own version of: it skips them, or holds copies of their marks. Restoring
 * any of these changes something.
 */
export function overriddenOn(decor: DecorDoc, date: CalendarDate): DateMarkRule[] {
  const copied = new Set(dateRules(decor, date).flatMap((r) => r.marks.flatMap((m) => (m.source ? [m.source.rule] : []))))
  // A skipped date the rule no longer reaches (and holds no copies for) has nothing to restore.
  return decor.rules.filter((r) => !isDateOnly(r) && (copied.has(r.id) || (isDateExcluded(r, date) && occursOn(r.schedule, date))))
}

/**
 * Gives a date back what one rule says: drops the date's copies of that rule's marks (edited or not)
 * and stops skipping it. Marks the user added, other rules' copies, arrangement settings, month-level
 * hiding and every other date stay as they are.
 */
export function restoreRuleOnDate(decor: DecorDoc, date: CalendarDate, ruleId: string): DecorDoc {
  const rule = ruleOf(decor, ruleId) ?? fail(`there is no rule ${ruleId}`)
  if (isDateOnly(rule)) fail(`rule ${ruleId} covers one date only`)
  let next = decor
  for (const own of dateRules(decor, date)) {
    for (const mark of own.marks) {
      if (mark.source?.rule === ruleId) next = discardMark(next, own.id, mark.id)
    }
  }
  return setDateExcluded(next, ruleId, date, false)
}

export type Edited = { decor: DecorDoc; ruleId: string; markId: string }

/**
 * Changes a mark on one date only. A mark from a shared rule is first copied for this date; the
 * result says where the changed mark now is.
 */
export function editMarkOnDate(decor: DecorDoc, date: CalendarDate, ruleId: string, markId: string, changes: Partial<Omit<DateMark, 'id'>>, ids: Ids): Edited {
  const rule = ruleOf(decor, ruleId) ?? fail(`there is no rule ${ruleId}`)
  if (isDateOnly(rule)) return { decor: updateMark(decor, ruleId, markId, changes), ruleId, markId }
  // A change that changes nothing must not copy anything.
  if (updateMark(decor, ruleId, markId, changes) === decor) return { decor, ruleId, markId }
  const own = customizeDate(decor, date, [ruleId], ids)
  const copy = own.copies.get(markId) ?? fail(`rule ${ruleId} has no mark ${markId}`)
  const holder = own.decor.rules.find((r) => r.marks.some((m) => m.id === copy))!
  return { decor: updateMark(own.decor, holder.id, copy, changes), ruleId: holder.id, markId: copy }
}

/** Takes a mark off one date only; other dates of a shared rule keep it. */
export function removeMarkOnDate(decor: DecorDoc, date: CalendarDate, ruleId: string, markId: string, ids: Ids): DecorDoc {
  const rule = ruleOf(decor, ruleId) ?? fail(`there is no rule ${ruleId}`)
  if (isDateOnly(rule)) return discardMark(decor, ruleId, markId)
  const own = customizeDate(decor, date, [ruleId], ids)
  const copy = own.copies.get(markId) ?? fail(`rule ${ruleId} has no mark ${markId}`)
  return discardMark(own.decor, own.decor.rules.find((r) => r.marks.some((m) => m.id === copy))!.id, copy)
}

/** The shared rules showing on a date. */
export const sharedRulesOn = (decor: DecorDoc, date: CalendarDate) => [...new Set(marksOnDate(decor, date).flatMap((e) => (isDateOnly(e.rule) ? [] : [e.rule.id])))]

/**
 * Moves a mark one place up or down on a date. Only this date changes: if shared rules show there,
 * the date first gets its own copies.
 */
export function moveOnDate(decor: DecorDoc, date: CalendarDate, markId: string, direction: 'up' | 'down', ids: Ids): DecorDoc {
  const order = marksOnDate(decor, date).map((e) => e.mark.id)
  const at = order.indexOf(markId)
  if (at < 0) fail(`mark ${markId} is not on this date`)
  const to = at + (direction === 'up' ? 1 : -1)
  if (to < 0 || to >= order.length) return decor

  const own = customizeDate(decor, date, sharedRulesOn(decor, date), ids)
  const wanted = order.map((id) => own.copies.get(id) ?? id)
  ;[wanted[at], wanted[to]] = [wanted[to], wanted[at]]
  return relayer(own.decor, marksOnDate(own.decor, date), wanted)
}

/** Numbers the layers 0, 1, 2… in the wanted order. */
function relayer(decor: DecorDoc, entries: DateEntry[], wanted: string[]): DecorDoc {
  return entries.reduce((d, { rule, mark }) => updateRule(d, rule.id, { marks: ruleOf(d, rule.id)!.marks.map((m) => (m.id === mark.id ? { ...m, layer: wanted.indexOf(mark.id) } : m)) }), decor)
}

/** Reorders within one rule, which changes every date the rule covers. */
export function moveInRule(decor: DecorDoc, ruleId: string, markId: string, direction: 'up' | 'down'): DecorDoc {
  const rule = ruleOf(decor, ruleId) ?? fail(`there is no rule ${ruleId}`)
  const entries = rule.marks.map((mark) => ({ rule, mark })).sort((a, b) => a.mark.layer - b.mark.layer)
  const wanted = entries.map((e) => e.mark.id)
  const at = wanted.indexOf(markId)
  if (at < 0) fail(`rule ${ruleId} has no mark ${markId}`)
  const to = at + (direction === 'up' ? 1 : -1)
  if (to < 0 || to >= wanted.length) return decor
  ;[wanted[at], wanted[to]] = [wanted[to], wanted[at]]
  return relayer(decor, entries, wanted)
}

/**
 * Ends a rule the day before `from` and continues it from that date as a new rule with the given
 * schedule (its start is set to `from`). Earlier dates keep exactly what they had. The new rule
 * begins with copies of the marks, the skipped dates and month settings from `from` on.
 */
export function splitRule(decor: DecorDoc, ruleId: string, from: CalendarDate, schedule: Schedule, ids: Ids): DecorDoc {
  const rule = ruleOf(decor, ruleId) ?? fail(`there is no rule ${ruleId}`)
  const old = rule.schedule
  if (old.type === 'date') fail('a rule for one date has no later period')
  if (schedule.type === 'date') fail('the later period must be a range or a recurring rule')
  weekdayOf(from)
  if (old.start && compareDates(from, old.start) <= 0) fail('the new period must begin after the rule starts')
  if (old.end && compareDates(from, old.end) > 0) fail('the new period must begin before the rule ends')

  const copies = new Map<string, string>()
  const marks = rule.marks.map((mark) => {
    const id = ids.mark()
    copies.set(mark.id, id)
    return { ...mark, id }
  })
  const id = ids.rule()
  const excluded = rule.excluded?.filter((d) => compareDates(d, from) >= 0)
  const later = checkSchedule({ ...schedule, start: from })
  const ended = updateRule(decor, ruleId, { schedule: { ...old, end: previousDay(from) } })
  const next = insertAfter(ended, ruleId, { id, enabled: rule.enabled, schedule: later, marks, ...(excluded?.length && { excluded }) })

  // A later date's copies now belong to the new rule.
  const rules = next.rules.map((r) =>
    r.schedule.type === 'date' && compareDates(r.schedule.date, from) >= 0 && r.marks.some((m) => m.source?.rule === ruleId)
      ? { ...r, marks: r.marks.map((m) => (m.source?.rule === ruleId ? { ...m, source: { rule: id, mark: copies.get(m.source.mark) ?? m.source.mark } } : m)) }
      : r,
  )

  // Month settings that reach the new period follow it.
  const months: Record<string, MonthDecor> = {}
  for (const [key, month] of Object.entries(next.months)) {
    if (key < monthKey(from)) {
      months[key] = month
      continue
    }
    const days = month.days && Object.fromEntries(Object.entries(month.days).map(([day, a]) => [day, (key > monthKey(from) || Number(day) >= from.day ? renamed(a, copies) : null) ?? a]))
    months[key] = {
      ...month,
      ...(days && { days }),
      ...(month.arrangement && key > monthKey(from) && { arrangement: renamed(month.arrangement, copies) ?? month.arrangement }),
      ...(month.hidden?.includes(ruleId) && { hidden: [...month.hidden, id].sort() }),
    }
  }
  return { ...next, rules, months }
}

/**
 * Applies a chosen asset, then records its use, and only then: nothing counts as used unless it is
 * really on the calendar. Returns what to tell the user, if anything went wrong.
 */
export async function applyThenRecord(apply: () => string | null, record: () => Promise<string | null>): Promise<{ applied: boolean; problem: string | null }> {
  const refused = apply()
  if (refused) return { applied: false, problem: refused }
  const unrecorded = await record()
  return { applied: true, problem: unrecorded && `已套用，但無法記錄到最近使用：${unrecorded}` }
}
