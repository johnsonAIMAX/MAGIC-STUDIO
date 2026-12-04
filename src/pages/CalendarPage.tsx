import { useEffect, useState } from 'react'
import { ArrowLeftIcon, RedoIcon, UndoIcon } from '../components/icons'
import { AnnouncementField } from '../calendar/AnnouncementField'
import { CopyPreviousMonth } from '../calendar/CopyPreviousMonth'
import { BrushTools, WeeklyTools } from '../calendar/MarkingTools'
import { countStatuses, dayRange, monthKey, monthOf, STATUS_LABEL, type Status } from '../calendar/model'
import { MonthGridView } from '../calendar/MonthGridView'
import { DateEditor } from '../calendar/marks/DateEditor'
import { RulesDialog } from '../calendar/marks/RulesDialog'
import { useMediaQuery } from '../calendar/marks/useMediaQuery.ts'
import { MonthPicker } from '../calendar/MonthPicker'
import { visibleMonth } from '../calendar/picker'
import { PosterPreview } from '../calendar/PosterPreview'
import { useMarkPictures } from '../calendar/render/useMarkPictures.ts'
import type { CalendarSession } from '../calendar/useCalendarSession'
import { useToday } from '../calendar/useToday'
import { FEATURES } from '../features'
import { Modal } from '../library/ui/parts'
import { useAssetLibrary } from '../library/useAssetLibrary'
import { href } from '../router'
import './CalendarPage.css'
import '../calendar/marks/DateMarks.css'

/** Text fields keep the browser's own undo. */
function isTypingTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable || target instanceof HTMLTextAreaElement) return true
  return target instanceof HTMLInputElement && !['radio', 'checkbox', 'button', 'range', 'color'].includes(target.type)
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

  // Date decorations: a separate mode, so that tapping a day never marks a status by surprise.
  const library = useAssetLibrary(session.doc)
  const art = useMarkPictures(session.doc, library)
  const wide = useMediaQuery('(min-width: 1024px)')
  const [decorating, setDecorating] = useState(false)
  const [editing, setEditing] = useState<{ key: string; day: number } | null>(null)
  const [rulesOpen, setRulesOpen] = useState(false)
  const editingDay = decorating && editing?.key === key ? editing.day : null
  const decorate = (on: boolean) => {
    setDecorating(on)
    setEditing(null)
    setStart(null)
  }

  const pick = (day: number, extend: boolean) => {
    if (decorating) return setEditing({ key, day })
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

  const hint = decorating
    ? '目前是日期裝飾模式，點日期不會改變狀態。選一個狀態即回到標記模式。'
    : rangeMode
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

  const editor = editingDay !== null && (
    <DateEditor
      key={`${key}-${editingDay}`}
      session={session}
      library={library}
      pictures={art.pictures}
      date={{ ...month, day: editingDay }}
      onDate={(day) => setEditing({ key, day })}
      onManageRules={() => setRulesOpen(true)}
      onClose={() => setEditing(null)}
    />
  )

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

      <div className="calendar__work" data-editing={(wide && editingDay !== null) || undefined}>
        <BrushTools
          brush={decorating ? null : brush}
          onBrush={(next) => {
            setBrush(next)
            decorate(false)
          }}
          rangeMode={rangeMode}
          onRangeMode={(on) => {
            setRangeMode(on)
            decorate(false)
          }}
          hint={hint}
        />

        <section className="cal-tools cal-tools--decor" aria-labelledby="cal-decor-title">
          <h2 id="cal-decor-title" className="t-label">
            日期裝飾
          </h2>
          <div className="cal-brushes">
            <button type="button" className="cal-chip cal-decor__mode" aria-pressed={decorating} onClick={() => decorate(!decorating)}>
              {decorating ? '結束裝飾模式' : '裝飾日期'}
            </button>
            <button type="button" className="cal-chip" aria-haspopup="dialog" onClick={() => setRulesOpen(true)}>
              重複規則
            </button>
          </div>
          {decorating && (
            <p className="cal-tools__hint" role="status">
              點一個日期，編輯它的圖案與文字。裝飾不會改變營業狀態。
            </p>
          )}
        </section>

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
            pictures={art.pictures}
            decorating={decorating}
            selected={editingDay}
            rangeStart={decorating ? null : rangeStart}
            onPick={pick}
            onCancelRange={() => setStart(null)}
          />
        </section>

        {wide && editor && (
          <aside className="dm-panel surface-elevated" aria-label="日期裝飾">
            {editor}
          </aside>
        )}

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
        art={art}
        format={session.format}
        orientation={session.orientation}
        onFormat={session.setFormat}
        onOrientation={session.setOrientation}
        onTheme={(t) => session.chooseTheme(month, t)}
      />

      <p className="calendar__note">月曆資料只保留在目前開啟的頁面中，不會儲存；重新整理或關閉分頁後會清除。</p>

      {!wide && editor && (
        <Modal label="日期裝飾" className="dm-dialog dm-dialog--day" onClose={() => setEditing(null)}>
          {editor}
        </Modal>
      )}
      {rulesOpen && <RulesDialog session={session} library={library} date={{ ...month, day: editingDay ?? 1 }} onClose={() => setRulesOpen(false)} />}
    </div>
  )
}
