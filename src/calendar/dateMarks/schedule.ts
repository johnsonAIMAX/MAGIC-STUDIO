/*
 * When a date mark rule applies. Dates are calendar components, as everywhere in ../dates.ts: no
 * timestamps and no date strings.
 */
import { daysInMonth, weekdayOf, type CalendarDate, type Weekday, type YearMonth } from '../dates.ts'
import { fail } from './mark.ts'

/**
 * The period a recurring schedule runs for. Both ends are included; a missing end leaves it open in
 * that direction. Ending a rule is setting `end`: the dates up to it stay marked.
 */
export type Bounds = { start?: CalendarDate; end?: CalendarDate }

export type Schedule =
  | { type: 'date'; date: CalendarDate }
  /** Both ends included; may cross months and years. */
  | { type: 'range'; start: CalendarDate; end: CalendarDate }
  /** Every such weekday of every month in its period; Monday = 0. */
  | ({ type: 'weekly'; weekdays: Weekday[] } & Bounds)
  /** These day numbers of every month in its period. A month without a day (29–31) simply skips it. */
  | ({ type: 'monthly'; days: number[] } & Bounds)

export type ScheduleType = Schedule['type']
export type RecurringSchedule = Extract<Schedule, { type: 'weekly' | 'monthly' }>

export const isRecurring = (schedule: Schedule): schedule is RecurringSchedule => schedule.type === 'weekly' || schedule.type === 'monthly'

export function checkDate(input: CalendarDate, name: string): CalendarDate {
  if (typeof input !== 'object' || input === null) fail(`${name} must be a date`)
  const { year, month, day } = input
  weekdayOf({ year, month, day }) // throws for any date that does not exist
  return { year, month, day }
}

export const compareDates = (a: CalendarDate, b: CalendarDate) => a.year - b.year || a.month - b.month || a.day - b.day

function checkOrder(start: CalendarDate, end: CalendarDate) {
  if (compareDates(start, end) > 0) fail('a rule must not end before it starts')
}

/** Only the ends that were given appear in the result. */
function checkBounds(input: Bounds): Bounds {
  const bounds: Bounds = {}
  if (input.start !== undefined) bounds.start = checkDate(input.start, 'start')
  if (input.end !== undefined) bounds.end = checkDate(input.end, 'end')
  if (bounds.start && bounds.end) checkOrder(bounds.start, bounds.end)
  return bounds
}

const within = ({ start, end }: Bounds, date: CalendarDate) => (!start || compareDates(start, date) <= 0) && (!end || compareDates(date, end) <= 0)

/** A non-empty list of whole numbers in range, returned sorted and without repeats. */
function checkChoices(input: unknown, min: number, max: number, name: string): number[] {
  if (!Array.isArray(input) || input.length === 0) fail(`choose at least one ${name}`)
  for (const value of input) {
    if (!Number.isInteger(value) || value < min || value > max) fail(`${name} must be a whole number from ${min} to ${max}, got ${String(value)}`)
  }
  return [...new Set(input as number[])].sort((a, b) => a - b)
}

export function checkSchedule(input: Schedule): Schedule {
  if (typeof input !== 'object' || input === null) fail('schedule must be an object')
  switch (input.type) {
    case 'date':
      return { type: 'date', date: checkDate(input.date, 'date') }
    case 'range': {
      const start = checkDate(input.start, 'start')
      const end = checkDate(input.end, 'end')
      checkOrder(start, end)
      return { type: 'range', start, end }
    }
    case 'weekly':
      return { type: 'weekly', weekdays: checkChoices(input.weekdays, 0, 6, 'weekday') as Weekday[], ...checkBounds(input) }
    case 'monthly':
      return { type: 'monthly', days: checkChoices(input.days, 1, 31, 'day of month'), ...checkBounds(input) }
    default:
      return fail(`unknown rule type ${String((input as { type: unknown }).type)}`)
  }
}

/** Throws for a date that does not exist. */
export function occursOn(schedule: Schedule, date: CalendarDate): boolean {
  const weekday = weekdayOf(date)
  switch (schedule.type) {
    case 'date':
      return compareDates(schedule.date, date) === 0
    case 'range':
      return within(schedule, date)
    case 'weekly':
      return within(schedule, date) && schedule.weekdays.includes(weekday)
    case 'monthly':
      return within(schedule, date) && schedule.days.includes(date.day)
  }
}

/** The days of one month on which the schedule applies, in order. */
export function daysOccurring(schedule: Schedule, { year, month }: YearMonth): number[] {
  const days: number[] = []
  for (let day = 1; day <= daysInMonth(year, month); day++) if (occursOn(schedule, { year, month, day })) days.push(day)
  return days
}
