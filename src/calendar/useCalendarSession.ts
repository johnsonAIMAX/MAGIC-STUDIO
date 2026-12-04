import { useCallback, useEffect, useState } from 'react'
import { useHistory } from '../studio/history'
import type { Weekday, YearMonth } from './dates'
import type { FormatId, Orientation } from './layouts/formats.ts'
import type { ThemeId } from './themes/theme.ts'
import { changedMonth, copyPrevious, EMPTY_DOC, hasContent, monthKey, sameContent, setAnnouncement, setStatus, setTheme, toggleWeekly, type CalendarDoc, type Status } from './model'

/*
 * Calendar state that must survive moving between pages. It is owned by the app shell and kept in
 * memory only: nothing is written to browser storage or sent anywhere, so a reload starts afresh.
 * The contents have their own undo / redo history (same hook as the photo studio).
 */
export function useCalendarSession() {
  /** The month the user picked; null = follow today's month. */
  const [chosenMonth, setChosenMonth] = useState<YearMonth | null>(null)
  /** Which poster is previewed. A view setting, so not part of undo. */
  const [format, setFormat] = useState<FormatId>('ig-feed')
  const [orientation, setOrientation] = useState<Orientation>('portrait')
  const history = useHistory<CalendarDoc>(EMPTY_DOC, { equals: sameContent })
  const { set } = history

  const mark = useCallback((ym: YearMonth, days: number[], status: Status) => set((doc) => setStatus(doc, ym, days, status)), [set])
  const toggleClosing = useCallback((ym: YearMonth, weekday: Weekday) => set((doc) => toggleWeekly(doc, ym, weekday)), [set])

  // Continuous typing is one undo step; a pause of two seconds starts another.
  const announce = useCallback(
    (ym: YearMonth, text: string) => set((doc) => setAnnouncement(doc, ym, text), { group: `announcement:${monthKey(ym)}`, windowMs: 2000 }),
    [set],
  )
  const chooseTheme = useCallback((ym: YearMonth, theme: ThemeId) => set((doc) => setTheme(doc, ym, theme)), [set])
  const copyFromPrevious = useCallback((ym: YearMonth) => set((doc) => copyPrevious(doc, ym)), [set])

  /** Undo or redo, and show the month where the change happens. */
  const travel = (direction: 'undo' | 'redo', onScreen: YearMonth) => {
    const at = history.undoCount
    const target = history.entries[direction === 'undo' ? at - 1 : at + 1]
    if (!target) return
    const month = changedMonth(history.present, target)
    if (month && (month.year !== onScreen.year || month.month !== onScreen.month)) setChosenMonth(month)
    history[direction]()
  }

  // Marks live only in this page, so ask before a reload or close would discard them.
  const unsaved = hasContent(history.present)
  useEffect(() => {
    if (!unsaved) return
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [unsaved])

  return {
    chosenMonth,
    setChosenMonth,
    format,
    setFormat,
    orientation,
    setOrientation,
    doc: history.present,
    canUndo: history.canUndo,
    canRedo: history.canRedo,
    undo: (onScreen: YearMonth) => travel('undo', onScreen),
    redo: (onScreen: YearMonth) => travel('redo', onScreen),
    mark,
    toggleClosing,
    announce,
    chooseTheme,
    copyFromPrevious,
  }
}

export type CalendarSession = ReturnType<typeof useCalendarSession>
