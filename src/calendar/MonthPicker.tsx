import { useState, type KeyboardEvent } from 'react'
import { ArrowLeftIcon, ArrowRightIcon } from '../components/icons'
import type { YearMonth } from './dates'
import { canGoBack, canGoForward, parseYear, step } from './picker'

const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1)

type Props = {
  month: YearMonth
  /** True while the calendar follows today's month. */
  following: boolean
  onChoose: (month: YearMonth) => void
  onFollowToday: () => void
}

export function MonthPicker({ month, following, onChoose, onFollowToday }: Props) {
  // What is being typed in the year field; null = show the current year.
  const [typed, setTyped] = useState<string | null>(null)
  const result = typed === null ? null : parseYear(typed)
  const [showError, setShowError] = useState(false)
  const error = showError && result && !result.ok ? result.error : null

  const choose = (next: YearMonth) => {
    setTyped(null)
    setShowError(false)
    onChoose(next)
  }

  /** Enter or leaving the field: apply a valid year, otherwise explain. */
  const commit = () => {
    if (!result) return
    if (!result.ok) return setShowError(true)
    if (result.year !== month.year) choose({ year: result.year, month: month.month })
    else setTyped(null)
  }

  const onType = (text: string) => {
    setTyped(text)
    setShowError(false)
    // A complete four-digit year applies straight away.
    const parsed = parseYear(text)
    if (parsed.ok && text.trim().length === 4) choose({ year: parsed.year, month: month.month })
  }

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') commit()
    if (e.key === 'Escape') {
      setTyped(null)
      setShowError(false)
    }
  }

  return (
    <div className="cal-picker">
      <div className="cal-picker__row">
        <button type="button" className="icon-btn cal-picker__step" aria-label="上一個月" title="上一個月" disabled={!canGoBack(month)} onClick={() => choose(step(month, -1))}>
          <ArrowLeftIcon size={20} />
        </button>

        <label className="cal-field">
          <input
            className="cal-field__input cal-field__input--year"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            maxLength={6}
            aria-label="年份"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'cal-year-error' : undefined}
            value={typed ?? String(month.year)}
            onFocus={(e) => e.target.select()}
            onChange={(e) => onType(e.target.value)}
            onBlur={commit}
            onKeyDown={onKeyDown}
          />
          <span className="cal-field__unit">年</span>
        </label>

        <label className="cal-field">
          <select className="cal-field__input" aria-label="月份" value={month.month} onChange={(e) => choose({ year: month.year, month: Number(e.target.value) })}>
            {MONTHS.map((m) => (
              <option key={m} value={m}>
                {m} 月
              </option>
            ))}
          </select>
        </label>

        <button type="button" className="icon-btn cal-picker__step" aria-label="下一個月" title="下一個月" disabled={!canGoForward(month)} onClick={() => choose(step(month, 1))}>
          <ArrowRightIcon size={20} />
        </button>
      </div>

      <button
        type="button"
        className="btn btn-secondary cal-picker__today"
        disabled={following}
        onClick={() => {
          setTyped(null)
          setShowError(false)
          onFollowToday()
        }}
      >
        回到本月
      </button>

      <p id="cal-year-error" className="cal-picker__error" role="alert">
        {error}
      </p>
    </div>
  )
}
