import { useRef, useState } from 'react'
import type { YearMonth } from './dates'
import { ANNOUNCEMENT_LIMIT, announcementLength } from './model'

type Props = {
  month: YearMonth
  value: string
  onChange: (text: string) => void
}

/** The month's announcement. Text over the limit is kept as typed and flagged, never cut. */
export function AnnouncementField({ month, value, onChange }: Props) {
  // While an input method is composing (注音, 拼音…), hold the unfinished text here so that it
  // reaches the calendar and its undo history only once the characters are chosen.
  const composing = useRef(false)
  const [draft, setDraft] = useState<string | null>(null)
  const length = announcementLength(value)
  const over = length > ANNOUNCEMENT_LIMIT

  return (
    <section className="cal-tools cal-tools--announce" aria-labelledby="cal-announce-title">
      <h2 id="cal-announce-title" className="t-label">
        {month.month} 月公告
      </h2>
      <textarea
        className="cal-announce__input"
        rows={3}
        aria-labelledby="cal-announce-title"
        aria-describedby="cal-announce-count cal-announce-warning"
        placeholder="例如：本月新品上市，歡迎提早預訂。"
        data-over={over || undefined}
        value={draft ?? value}
        onCompositionStart={(e) => {
          composing.current = true
          setDraft(e.currentTarget.value)
        }}
        onCompositionEnd={(e) => {
          composing.current = false
          setDraft(null)
          onChange(e.currentTarget.value)
        }}
        onChange={(e) => (composing.current ? setDraft(e.target.value) : onChange(e.target.value))}
      />
      <div className="cal-announce__foot cal-tools__hint">
        <p id="cal-announce-warning" className="cal-announce__warning" role="status">
          {over ? `超過 ${ANNOUNCEMENT_LIMIT} 字，版面可能放不下。文字不會自動刪減。` : ''}
        </p>
        <p id="cal-announce-count" className="cal-announce__count" data-over={over || undefined}>
          {length} / {ANNOUNCEMENT_LIMIT} 字
        </p>
      </div>
    </section>
  )
}
