import { useRef, useState } from 'react'
import type { YearMonth } from './dates'
import { copyPlan, monthKey, type CalendarDoc, type CopyPlan } from './model'

type Props = {
  month: YearMonth
  doc: CalendarDoc
  onCopy: () => void
}

function explain(plan: CopyPlan) {
  if (!plan.from) return '沒有更早的月份可以沿用。'
  const name = `${plan.from.year} 年 ${plan.from.month} 月`
  if (plan.kind === 'unavailable') return `${name}在本次開啟頁面後尚未編輯，沒有可沿用的內容。`
  if (plan.kind === 'same') return `本月的每週公休、公告與主題，已和 ${name}相同。`
  return `沿用 ${name}的每週公休、公告與主題；不含個別標記的日期。`
}

/** Copies the previous month's settings, asking first when that would replace this month's own. */
export function CopyPreviousMonth({ month, doc, onCopy }: Props) {
  const plan = copyPlan(doc, month)
  const key = monthKey(month)
  // The question stays only while the calendar is exactly as it was when asked.
  const [asked, setAsked] = useState<{ key: string; doc: CalendarDoc } | null>(null)
  const confirming = plan.kind === 'overwrite' && asked?.key === key && asked.doc === doc
  const button = useRef<HTMLButtonElement>(null)
  const possible = plan.kind === 'ready' || plan.kind === 'overwrite'

  const close = () => {
    setAsked(null)
    button.current?.focus()
  }

  return (
    <section className="cal-tools cal-tools--copy" aria-labelledby="cal-copy-title">
      <h2 id="cal-copy-title" className="t-label cal-copy__title">
        沿用上個月
      </h2>
      <button
        ref={button}
        type="button"
        className="cal-chip cal-copy__button"
        // Not `disabled`: copying leaves nothing more to copy, and keyboard focus should stay here.
        aria-disabled={!possible || undefined}
        aria-expanded={plan.kind === 'overwrite' ? confirming : undefined}
        aria-describedby="cal-copy-hint"
        onClick={() => {
          if (plan.kind === 'overwrite') setAsked({ key, doc })
          else if (possible) onCopy()
        }}
      >
        複製上個月設定
      </button>
      {confirming && (
        <div
          className="cal-copy__confirm"
          role="group"
          aria-labelledby="cal-copy-question"
          onKeyDown={(e) => e.key === 'Escape' && close()}
        >
          <p id="cal-copy-question">要取代本月目前的每週公休、公告與主題嗎？個別標記的日期會保留，之後也可以復原。</p>
          <div className="cal-copy__actions">
            <button
              type="button"
              className="cal-chip"
              onClick={() => {
                onCopy()
                close()
              }}
            >
              確定取代
            </button>
            <button type="button" className="cal-chip" autoFocus onClick={close}>
              取消
            </button>
          </div>
        </div>
      )}
      <p id="cal-copy-hint" className="cal-tools__hint" role="status">
        {explain(plan)}
      </p>
    </section>
  )
}
