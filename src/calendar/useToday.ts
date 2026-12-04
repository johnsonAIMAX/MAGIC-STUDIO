import { useEffect, useState } from 'react'
import { currentDate, isSameDate, type CalendarDate } from './dates'
import { msUntilNextDay } from './picker'

/*
 * Today's local date, kept current: it changes at local midnight, and is re-checked when the page
 * becomes visible or focused again (timers are paused on sleeping phones and background tabs).
 */
export function useToday(): CalendarDate {
  const [today, setToday] = useState(() => currentDate())

  useEffect(() => {
    let timer = 0
    const refresh = () => {
      const now = new Date()
      const next = currentDate(now)
      setToday((prev) => (isSameDate(prev, next) ? prev : next))
      window.clearTimeout(timer)
      // A little past midnight, so an early timer never lands on the old day.
      timer = window.setTimeout(refresh, msUntilNextDay(now) + 500)
    }
    refresh()
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('focus', refresh)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('focus', refresh)
    }
  }, [])

  return today
}
