import { useEffect, useState } from 'react'
import { ArrowLeftIcon, RedoIcon, UndoIcon } from '../components/icons'
import { AnnouncementField } from '../calendar/AnnouncementField'
import { CopyPreviousMonth } from '../calendar/CopyPreviousMonth'
import { BrushTools, WeeklyTools } from '../calendar/MarkingTools'
import { countStatuses, dayRange, monthKey, monthOf, STATUS_LABEL, type Status } from '../calendar/model'
import { MonthGridView } from '../calendar/MonthGridView'
import { MonthPicker } from '../calendar/MonthPicker'
import { visibleMonth } from '../calendar/picker'
import { PosterPreview } from '../calendar/PosterPreview'
import type { CalendarSession } from '../calendar/useCalendarSession'
import { useToday } from '../calendar/useToday'
import { FEATURES } from '../features'
import { href } from '../router'
import './CalendarPage.css'

/** Text fields keep the browser's own undo. */
function isTypingTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable || target instanceof HTMLTextAreaElement) return true
  return target instanceof HTMLInputElement && !['radio', 'checkbox', 'button'].includes(target.type)
}

export function CalendarPage({ session }: { session: CalendarSession }) {
  const today = useToday()
  const month = visibleMonth(session.chosenMonth, today)
  const key = monthKey(month)

  const [brush, setBrush] = useState<Status>('full')
  const [rangeMode, setRangeMode] = useState(false)
  // A range start and the last tapped day belong to one month; changing month drops them.
  const [start, setStart] = useState<{ key: string; day: number } | null>(null)
  const [anchor, setAnchor] = useState<{ key: string; day: number } | null>(null)
  const rangeStart = start?.key === key ? start.day : null

  const pick = (day: number, extend: boolean) => {
    if (extend && anchor?.key === key) {
      // Shift + click / Enter: from the last day to this one.
      session.mark(month, dayRange(anchor.day, day), brush)
      setStart(null)
    } else if (rangeMode) {
      if (rangeStart === null) return setStart({ key, day })
      session.mark(month, dayRange(rangeStart, day), brush)
      setStart(null)
    } else {
      session.mark(month, [day], brush)
    }
    setAnchor({ key, day })
  }

  const hint = rangeMode
    ? rangeStart === null
      ? '點選範圍的第一天。'
      : `已選 ${month.month} 月 ${rangeStart} 日，再點最後一天即標記為${STATUS_LABEL[brush]}。`
    : `點選日期即標記為${STATUS_LABEL[brush]}。按住 Shift 可選取連續日期。`

  // Ctrl / ⌘ + Z, Shift + Z and Y. Re-subscribed each render so it sees the latest history.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || isTypingTarget(e.target)) return
      const k = e.key.toLowerCase()
      if (k !== 'z' && k !== 'y') return
      const redo = k === 'y' || e.shiftKey
      if (redo ? !session.canRedo : !session.canUndo) return
      e.preventDefault()
      setStart(null)
      if (redo) session.redo(month)
      else session.undo(month)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <div className="calendar">
      <div className="calendar__head">
        <a href={href('/')} className="back-link">
          <ArrowLeftIcon size={18} />
          返回首頁
        </a>
        <div className="calendar__title-row">
          <h1 className="calendar__title">{FEATURES.calendar.title}</h1>
          <div className="calendar__history" role="group" aria-label="復原與重做">
            <button
              type="button"
              className="icon-btn cal-history"
              aria-label="復原"
              title="復原（Ctrl+Z）"
              aria-keyshortcuts="Control+Z Meta+Z"
              disabled={!session.canUndo}
              onClick={() => {
                setStart(null)
                session.undo(month)
              }}
            >
              <UndoIcon size={20} />
            </button>
            <button
              type="button"
              className="icon-btn cal-history"
              aria-label="重做"
              title="重做（Ctrl+Shift+Z 或 Ctrl+Y）"
              aria-keyshortcuts="Control+Shift+Z Control+Y Meta+Shift+Z"
              disabled={!session.canRedo}
              onClick={() => {
                setStart(null)
                session.redo(month)
              }}
            >
              <RedoIcon size={20} />
            </button>
          </div>
        </div>
      </div>

      <MonthPicker
        month={month}
        following={session.chosenMonth === null}
        onChoose={session.setChosenMonth}
        onFollowToday={() => session.setChosenMonth(null)}
      />

      <div className="calendar__work">
        <BrushTools
          brush={brush}
          onBrush={setBrush}
          rangeMode={rangeMode}
          onRangeMode={(on) => {
            setRangeMode(on)
            setStart(null)
          }}
          hint={hint}
        />

        <section className="calendar__sheet surface-elevated">
          <h2 id="cal-month-title" className="calendar__month" aria-live="polite">
            <span className="calendar__year">{month.year} 年</span>
            <span className="calendar__month-name">{month.month} 月</span>
          </h2>
          <MonthGridView
            key={key}
            month={month}
            today={today}
            doc={session.doc}
            rangeStart={rangeStart}
            onPick={pick}
            onCancelRange={() => setStart(null)}
          />
        </section>

        <WeeklyTools
          closed={monthOf(session.doc, month).weeklyClosed}
          onToggle={(d) => session.toggleClosing(month, d)}
          counts={countStatuses(session.doc, month)}
        />

        <AnnouncementField
          key={key}
          month={month}
          value={monthOf(session.doc, month).announcement}
          onChange={(text) => session.announce(month, text)}
        />

        <CopyPreviousMonth
          month={month}
          doc={session.doc}
          onCopy={() => {
            setStart(null)
            session.copyFromPrevious(month)
          }}
        />
      </div>

      <PosterPreview
        month={month}
        doc={session.doc}
        format={session.format}
        orientation={session.orientation}
        onFormat={session.setFormat}
        onOrientation={session.setOrientation}
        onTheme={(t) => session.chooseTheme(month, t)}
      />

      <p className="calendar__note">月曆資料只保留在目前開啟的頁面中，不會儲存；重新整理或關閉分頁後會清除。</p>
    </div>
  )
}
