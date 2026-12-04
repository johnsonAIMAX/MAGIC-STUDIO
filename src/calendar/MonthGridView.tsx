import { useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react'
import { isSameDate, monthGrid, type CalendarDate, type YearMonth } from './dates'
import { canvasMeasure } from './layouts/measure.ts'
import { decorationFor, STATUS_LABEL, statusOf, type CalendarDoc } from './model'
import { GridMarks } from './render/GridMarks'
import type { Pictures } from './render/pictures.ts'

const WEEKDAYS = ['一', '二', '三', '四', '五', '六', '日']

type Props = {
  month: YearMonth
  today: CalendarDate
  doc: CalendarDoc
  /** What date marks draw. */
  pictures: Pictures
  /** Tapping a day opens its decorations instead of marking its status. */
  decorating: boolean
  /** The day whose decorations are being edited. */
  selected: number | null
  /** First day of a range waiting for its other end. */
  rangeStart: number | null
  /** A day was activated by tap, click, Enter or Space. `extend` = Shift was held. */
  onPick: (day: number, extend: boolean) => void
  onCancelRange: () => void
}

/**
 * The month as a Monday-first grid of day buttons. One button is in the tab order; arrow keys move
 * between days. Days of neighbouring months are shown faded and cannot be marked.
 */
export function MonthGridView({ month, today, doc, pictures, decorating, selected, rangeStart, onPick, onCancelRange }: Props) {
  const { weeks } = monthGrid(month)
  const days = weeks.flat().filter((c) => c.inMonth).length
  const buttons = useRef(new Map<number, HTMLButtonElement>())
  const [focusDay, setFocusDay] = useState(() => (today.year === month.year && today.month === month.month ? today.day : 1))
  const tabDay = Math.min(focusDay, days)
  // A month with several marks on some day gets taller rows on phones.
  const crowded = weeks.flat().some((c) => c.inMonth && decorationFor(doc, c).marks.length > 1)
  const [measure] = useState(() => canvasMeasure('sans-serif', 600))

  // Marks are placed in pixels, so follow the size of the day buttons (they are all alike).
  const table = useRef<HTMLTableElement>(null)
  const [size, setSize] = useState<{ w: number; h: number } | null>(null)
  useLayoutEffect(() => {
    const read = () => {
      const button = buttons.current.get(1)
      if (button) setSize((old) => (old?.w === button.clientWidth && old.h === button.clientHeight ? old : { w: button.clientWidth, h: button.clientHeight }))
    }
    read()
    const observer = new ResizeObserver(read)
    observer.observe(table.current!)
    return () => observer.disconnect()
  }, [])

  const moveTo = (day: number) => {
    const next = Math.max(1, Math.min(days, day))
    setFocusDay(next)
    buttons.current.get(next)?.focus()
  }

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>, day: number) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    const column = weeks.flat().findIndex((c) => c.inMonth && c.day === day) % 7
    const targets: Record<string, number> = {
      ArrowLeft: day - 1,
      ArrowRight: day + 1,
      ArrowUp: day - 7,
      ArrowDown: day + 7,
      Home: day - column,
      End: day + (6 - column),
    }
    if (e.key in targets) {
      e.preventDefault()
      const target = targets[e.key]
      // Up and down stay put at the first and last week.
      if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && (target < 1 || target > days)) return
      moveTo(target)
    }
    if (e.key === 'Escape') onCancelRange()
  }

  const onClick = (e: MouseEvent, day: number) => {
    setFocusDay(day)
    onPick(day, e.shiftKey)
  }

  return (
    <table ref={table} className="cal-grid" aria-labelledby="cal-month-title" data-weeks={weeks.length} data-decorating={decorating || undefined} data-crowded={crowded || undefined}>
      <thead>
        <tr>
          {WEEKDAYS.map((d, i) => (
            <th key={d} scope="col" abbr={`星期${d}`} aria-label={`星期${d}`} data-weekend={i > 4 || undefined}>
              {d}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {weeks.map((week) => (
          <tr key={`${week[0].month}-${week[0].day}`}>
            {week.map((cell) => {
              if (!cell.inMonth) {
                return (
                  <td key={`${cell.month}-${cell.day}`} data-outside>
                    <span className="cal-grid__day" aria-hidden="true">
                      {cell.day}
                    </span>
                  </td>
                )
              }
              const isToday = isSameDate(cell, today)
              const status = statusOf(doc, cell)
              const note = status !== 'open' ? STATUS_LABEL[status] : isToday ? '今天' : ''
              const decoration = decorationFor(doc, cell)
              const count = decoration.marks.length
              return (
                <td key={`${cell.month}-${cell.day}`} aria-current={isToday ? 'date' : undefined}>
                  <button
                    ref={(el) => {
                      if (el) buttons.current.set(cell.day, el)
                      else buttons.current.delete(cell.day)
                    }}
                    type="button"
                    className="cal-day"
                    data-day={cell.day}
                    data-status={status}
                    data-today={isToday || undefined}
                    data-range-start={rangeStart === cell.day || undefined}
                    data-marked={count > 0 || undefined}
                    data-selected={selected === cell.day || undefined}
                    tabIndex={cell.day === tabDay ? 0 : -1}
                    aria-label={`${cell.month} 月 ${cell.day} 日，${STATUS_LABEL[status]}${isToday ? '，今天' : ''}${rangeStart === cell.day ? '，範圍起點' : ''}${count ? `，${count} 個裝飾` : ''}${decorating ? '，編輯裝飾' : ''}`}
                    onClick={(e) => onClick(e, cell.day)}
                    onFocus={() => setFocusDay(cell.day)}
                    onKeyDown={(e) => onKeyDown(e, cell.day)}
                  >
                    <span className="cal-grid__day">{cell.day}</span>
                    <span className="cal-day__note">{note}</span>
                    {count > 0 && size && <GridMarks size={size} decoration={decoration} hasNote={note !== ''} status={status} pictures={pictures} measure={measure} />}
                  </button>
                </td>
              )
            })}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
