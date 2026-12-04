/*
 * What the rule form holds, and turning it into a schedule or into a message saying what is wrong.
 * Pure, so Node can test it.
 */
import { isoDate, parseIsoDate, type CalendarDate, type Weekday } from '../dates.ts'
import { compareDates, type Schedule, type ScheduleType } from '../dateMarks/schedule.ts'

export type RuleDraft = {
  type: ScheduleType
  /** Date field values; '' = not given. `date` is for the one-date rule only. */
  date: string
  start: string
  end: string
  weekdays: Weekday[]
  days: number[]
}

export const TYPE_NAME: Record<ScheduleType, string> = { date: '指定單日', range: '日期區間', weekly: '每週重複', monthly: '每月重複' }

export function draftOf(schedule: Schedule): RuleDraft {
  const blank: RuleDraft = { type: schedule.type, date: '', start: '', end: '', weekdays: [], days: [] }
  if (schedule.type === 'date') return { ...blank, date: isoDate(schedule.date) }
  return {
    ...blank,
    start: schedule.start ? isoDate(schedule.start) : '',
    end: schedule.end ? isoDate(schedule.end) : '',
    ...(schedule.type === 'weekly' && { weekdays: schedule.weekdays }),
    ...(schedule.type === 'monthly' && { days: schedule.days }),
  }
}

export type Built = { schedule: Schedule } | { problem: string }

const BAD_DATE = '請輸入有效的日期。'

/** `from`: the first day of a later period, which replaces the draft's own start. */
export function scheduleFrom(draft: RuleDraft, from?: CalendarDate): Built {
  if (draft.type === 'date') {
    const date = parseIsoDate(draft.date)
    return date ? { schedule: { type: 'date', date } } : { problem: BAD_DATE }
  }
  const start = from ?? (draft.start ? parseIsoDate(draft.start) : undefined)
  const end = draft.end ? parseIsoDate(draft.end) : undefined
  if (start === null || end === null) return { problem: BAD_DATE }
  if (start && end && compareDates(start, end) > 0) return { problem: '結束日不能早於開始日。' }
  if (draft.type === 'range') {
    return start && end ? { schedule: { type: 'range', start, end } } : { problem: '日期區間需要開始日與結束日。' }
  }
  const bounds = { ...(start && { start }), ...(end && { end }) }
  if (draft.type === 'weekly') {
    return draft.weekdays.length ? { schedule: { type: 'weekly', weekdays: draft.weekdays, ...bounds } } : { problem: '請至少選一個星期。' }
  }
  return draft.days.length ? { schedule: { type: 'monthly', days: draft.days, ...bounds } } : { problem: '請至少選一個日期。' }
}

/** Why a rule can not take new settings from this date on; null when it can. */
export function splitProblem(old: Schedule, from: CalendarDate | null): string | null {
  if (old.type === 'date') return '單日規則沒有之後的期間。'
  if (!from) return '請選擇新設定從哪一天開始。'
  if (old.start && compareDates(from, old.start) <= 0) return '新設定的開始日必須晚於原規則的開始日。'
  if (old.end && compareDates(from, old.end) > 0) return '新設定的開始日必須在原規則結束之前。'
  return null
}
