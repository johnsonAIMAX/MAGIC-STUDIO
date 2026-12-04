/* Pure logic behind the month / year picker and "follow today". No React, so it can be tested directly. */
import { MAX_YEAR, MIN_YEAR, nextMonth, previousMonth, type CalendarDate, type YearMonth } from './dates.ts'

/** The month on screen: the one the user chose, or today's month while following the calendar. */
export const visibleMonth = (chosen: YearMonth | null, today: CalendarDate): YearMonth =>
  chosen ?? { year: today.year, month: today.month }

export const canGoBack = ({ year, month }: YearMonth) => !(year === MIN_YEAR && month === 1)
export const canGoForward = ({ year, month }: YearMonth) => !(year === MAX_YEAR && month === 12)

export const step = (ym: YearMonth, direction: -1 | 1): YearMonth => {
  if (direction === -1) return canGoBack(ym) ? previousMonth(ym) : ym
  return canGoForward(ym) ? nextMonth(ym) : ym
}

export type YearInput = { ok: true; year: number } | { ok: false; error: string }

/** Validates a typed year. Full-width digits from a Chinese input method are accepted. */
export function parseYear(raw: string): YearInput {
  const s = raw.replace(/[０-９]/g, (d) => String.fromCharCode(d.charCodeAt(0) - 0xfee0)).trim()
  if (!s) return { ok: false, error: '請輸入年份。' }
  if (!/^\d+$/.test(s)) return { ok: false, error: '年份只能輸入數字，例如 2027。' }
  const year = Number(s)
  if (year < MIN_YEAR || year > MAX_YEAR) return { ok: false, error: `年份必須在 ${MIN_YEAR} 到 ${MAX_YEAR} 之間。` }
  return { ok: true, year }
}

/** Milliseconds until the next local midnight (23 or 25 hour days included). Always positive. */
export function msUntilNextDay(now: Date): number {
  const next = new Date(now.getTime())
  next.setHours(24, 0, 0, 0)
  return Math.max(1, next.getTime() - now.getTime())
}
