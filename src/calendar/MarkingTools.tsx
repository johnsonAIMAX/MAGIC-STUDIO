import type { Weekday } from './dates'
import { STATUS_LABEL, type Status } from './model'

const STATUSES: Status[] = ['full', 'closed', 'open']
const WEEKDAYS = ['一', '二', '三', '四', '五', '六', '日']

type BrushProps = {
  /** null while tapping a day does something else, so that choosing any status is a change. */
  brush: Status | null
  onBrush: (s: Status) => void
  rangeMode: boolean
  onRangeMode: (on: boolean) => void
  /** What to do next. */
  hint: string
}

/** Choose which status tapping a day applies, one day or a consecutive range at a time. */
export function BrushTools({ brush, onBrush, rangeMode, onRangeMode, hint }: BrushProps) {
  return (
    <section className="cal-tools cal-tools--brush" aria-labelledby="cal-brush-title">
      <h2 id="cal-brush-title" className="t-label">
        標記日期
      </h2>
      <div className="cal-brushes">
        <div className="cal-brushes__list" role="radiogroup" aria-label="要標記的狀態">
          {STATUSES.map((s) => (
            <label key={s} className="cal-chip" data-checked={brush === s || undefined}>
              <input type="radio" name="cal-brush" className="visually-hidden" checked={brush === s} onChange={() => onBrush(s)} />
              <span className="cal-swatch" data-status={s} aria-hidden="true" />
              {STATUS_LABEL[s]}
            </label>
          ))}
        </div>
        <button type="button" className="cal-chip cal-range" aria-pressed={rangeMode} onClick={() => onRangeMode(!rangeMode)}>
          選取範圍
        </button>
      </div>
      <p className="cal-tools__hint" role="status">
        {hint}
      </p>
    </section>
  )
}

type WeeklyProps = {
  closed: Weekday[]
  onToggle: (d: Weekday) => void
  counts: Record<Status, number>
}

export function WeeklyTools({ closed, onToggle, counts }: WeeklyProps) {
  return (
    <section className="cal-tools cal-tools--weekly" aria-labelledby="cal-weekly-title">
      <h2 id="cal-weekly-title" className="t-label">
        本月每週公休
      </h2>
      <div className="cal-weekly" role="group" aria-labelledby="cal-weekly-title">
        {WEEKDAYS.map((name, i) => (
          <button
            key={name}
            type="button"
            className="cal-chip cal-weekly__day"
            aria-label={`每週${name}公休`}
            aria-pressed={closed.includes(i as Weekday)}
            onClick={() => onToggle(i as Weekday)}
          >
            {name}
          </button>
        ))}
      </div>
      <p className="cal-tools__hint">個別標記的日期，優先於每週公休。</p>
      <p className="cal-summary">
        本月：營業 {counts.open} 天・額滿 {counts.full} 天・公休 {counts.closed} 天
      </p>
    </section>
  )
}
