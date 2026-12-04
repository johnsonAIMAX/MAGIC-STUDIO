/* The dates a rule covers. */
import type { Weekday } from '../dates.ts'
import type { ScheduleType } from '../dateMarks/schedule.ts'
import { Segmented } from './Fields'
import { TYPE_NAME, type RuleDraft } from './ruleDraft.ts'

const WEEKDAYS = ['一', '二', '三', '四', '五', '六', '日']

const toggle = <T extends number>(list: T[], value: T) => (list.includes(value) ? list.filter((v) => v !== value) : [...list, value].sort((a, b) => a - b))

function DateField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="dm-select">
      <span>{label}</span>
      <input className="lib-input" type="date" min="1900-01-01" value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  )
}

type Props = {
  value: RuleDraft
  onChange: (next: RuleDraft) => void
  /** The kinds offered; none = the kind is fixed. */
  types?: ScheduleType[]
  /** The start is decided elsewhere (a later period). */
  fixedStart?: boolean
}

export function RuleFields({ value, onChange, types, fixedStart = false }: Props) {
  const set = (changes: Partial<RuleDraft>) => onChange({ ...value, ...changes })
  const recurring = value.type === 'weekly' || value.type === 'monthly'
  return (
    <>
      {types && <Segmented label="規則類型" name="dm-type" value={value.type} onChange={(type) => set({ type })} options={types.map((t): [ScheduleType, string] => [t, TYPE_NAME[t]])} />}

      {value.type === 'date' && <DateField label="日期" value={value.date} onChange={(date) => set({ date })} />}

      {value.type === 'weekly' && (
        <div className="cal-weekly" role="group" aria-label="重複的星期">
          {WEEKDAYS.map((name, i) => (
            <button key={name} type="button" className="cal-chip cal-weekly__day" aria-label={`星期${name}`} aria-pressed={value.weekdays.includes(i as Weekday)} onClick={() => set({ weekdays: toggle(value.weekdays, i as Weekday) })}>
              {name}
            </button>
          ))}
        </div>
      )}

      {value.type === 'monthly' && (
        <>
          <div className="dm-days" role="group" aria-label="每月的日期">
            {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
              <button key={d} type="button" className="cal-chip" aria-label={`${d} 日`} aria-pressed={value.days.includes(d)} onClick={() => set({ days: toggle(value.days, d) })}>
                {d}
              </button>
            ))}
          </div>
          <p className="cal-tools__hint">沒有 29、30 或 31 日的月份會直接跳過，不會改到其他日期。</p>
        </>
      )}

      {value.type !== 'date' && (
        <>
          {!fixedStart && <DateField label={recurring ? '開始日（可留空）' : '開始日'} value={value.start} onChange={(start) => set({ start })} />}
          <DateField label={recurring ? '結束日（可留空）' : '結束日'} value={value.end} onChange={(end) => set({ end })} />
          <p className="cal-tools__hint">開始日與結束日都包含在內{recurring && '；留空表示不限'}。</p>
        </>
      )}
    </>
  )
}
